<?php
/**
 * Turns HTML into editable blocks.
 *
 * @package MimicManager
 */

declare( strict_types=1 );

namespace Wefik\MimicManager\Replicator;

use Wefik\MimicManager\Support\Problem;
use Wefik\MimicManager\Support\SafeHttp;

defined( 'ABSPATH' ) || exit;

/**
 * Reads a page or pasted HTML and rebuilds its structure and text with core blocks. Styles and scripts are left out.
 */
final class Replicator {

	private const MAX_BYTES = 2 * MB_IN_BYTES;
	private const DROP      = [ 'script', 'style', 'noscript', 'template', 'iframe', 'object', 'embed', 'form', 'svg', 'canvas', 'video', 'audio', 'link', 'meta' ];
	private const INLINE    = [ 'a', 'abbr', 'b', 'br', 'cite', 'code', 'del', 'em', 'i', 'ins', 'kbd', 'mark', 'q', 's', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u' ];

	/**
	 * Elements left out, by tag.
	 *
	 * @var array<string, int>
	 */
	private array $skipped = [];

	/**
	 * Blocks made, by name.
	 *
	 * @var array<string, int>
	 */
	private array $made = [];

	/**
	 * Constructor.
	 *
	 * @param string $base Address that relative links belong to. Empty for pasted HTML.
	 */
	private function __construct( private string $base ) {}

	/**
	 * Converts a page or pasted HTML.
	 *
	 * @param string $url     Public URL, or empty.
	 * @param string $html    Pasted HTML, used when there is no URL.
	 * @param string $section Section number from an earlier result, or empty for everything.
	 * @return array<string, mixed>
	 * @throws Problem When there is nothing to convert.
	 */
	public static function convert( string $url, string $html, string $section ): array {
		if ( '' !== $url ) {
			$page = SafeHttp::get( $url, self::MAX_BYTES );
			$url  = $page['url'];
			$html = $page['body'];
		}
		if ( '' === trim( $html ) || strlen( $html ) > self::MAX_BYTES ) {
			throw new Problem( esc_html__( 'Give a page address or paste up to 2 MB of HTML.', 'mimic-manager' ) );
		}
		$document = new \DOMDocument();
		$previous = libxml_use_internal_errors( true );
		if ( ! preg_match( '//u', $html ) ) {
			$html = mb_convert_encoding( $html, 'UTF-8', 'Windows-1252' );
		}
		// Browsers keep content that follows these closing tags; libxml would drop it.
		$html = (string) preg_replace( '#</(body|html)\s*>#i', '', $html );
		$document->loadHTML( '<?xml encoding="UTF-8">' . $html, LIBXML_NONET | LIBXML_COMPACT );
		libxml_clear_errors();
		libxml_use_internal_errors( $previous );

		$xpath = new \DOMXPath( $document );
		$body  = $xpath->query( '//body' )->item( 0 );
		if ( ! $body instanceof \DOMElement ) {
			throw new Problem( esc_html__( 'No page content was found in that HTML.', 'mimic-manager' ) );
		}
		$sections = [];
		foreach ( $xpath->query( '//body//*[self::header or self::nav or self::main or self::section or self::article or self::aside or self::footer]' ) as $index => $node ) {
			$heading    = $xpath->query( './/h1|.//h2|.//h3', $node )->item( 0 );
			$text       = $heading ? $heading->textContent : $node->textContent; // phpcs:ignore WordPress.NamingConventions.ValidVariableName -- DOM property.
			$sections[] = [
				'id'   => (string) $index,
				'tag'  => $node->nodeName, // phpcs:ignore WordPress.NamingConventions.ValidVariableName -- DOM property.
				'text' => wp_html_excerpt( trim( (string) preg_replace( '/\s+/u', ' ', $text ) ), 60, '…' ),
				'node' => $node,
			];
		}
		$target  = '' !== $section && isset( $sections[ (int) $section ] ) ? $sections[ (int) $section ]['node'] : $body;
		$self    = new self( $url );
		$content = implode( "\n\n", $self->children( $target ) );
		if ( '' === $content ) {
			throw new Problem( esc_html__( 'No text or images were found. The page may build its content with JavaScript; copy the HTML from your browser and paste it instead.', 'mimic-manager' ), 422 );
		}
		$title = $xpath->query( '//title' )->item( 0 );
		return [
			'title'    => $title ? sanitize_text_field( $title->textContent ) : '', // phpcs:ignore WordPress.NamingConventions.ValidVariableName -- DOM property.
			'content'  => $content,
			'sections' => array_map( static fn( array $item ): array => array_diff_key( $item, [ 'node' => 1 ] ), $sections ),
			'made'     => $self->made,
			'skipped'  => $self->skipped,
		];
	}

	/**
	 * Saves blocks as a draft page.
	 *
	 * @param string $title   Page title.
	 * @param string $content Block markup.
	 * @return array{id: int, edit: string}
	 * @throws Problem When the page cannot be created.
	 */
	public static function draft( string $title, string $content ): array {
		if ( ! current_user_can( 'edit_pages' ) || '' === trim( $content ) ) {
			throw new Problem( esc_html__( 'The draft could not be created.', 'mimic-manager' ), 403 );
		}
		$id = wp_insert_post(
			wp_slash(
				[
					'post_type'    => 'page',
					'post_status'  => 'draft',
					'post_title'   => sanitize_text_field( $title ),
					'post_content' => wp_kses_post( $content ),
				]
			),
			true
		);
		if ( is_wp_error( $id ) ) {
			throw new Problem( esc_html( $id->get_error_message() ), 500 );
		}
		return [
			'id'   => $id,
			'edit' => (string) get_edit_post_link( $id, 'raw' ),
		];
	}

	/**
	 * Converts the children of a node. Loose text and inline tags are joined into paragraphs.
	 *
	 * @param \DOMNode $node  Parent.
	 * @param int      $depth Nesting depth.
	 * @return string[]
	 */
	private function children( \DOMNode $node, int $depth = 0 ): array {
		$blocks = [];
		$inline = '';
		$flush  = function () use ( &$blocks, &$inline ): void {
			if ( '' !== trim( wp_strip_all_tags( $inline ) ) ) {
				$blocks[] = $this->block( 'paragraph', '<p>' . trim( $inline ) . '</p>' );
			}
			$inline = '';
		};
		// phpcs:disable WordPress.NamingConventions.ValidVariableName -- DOM properties.
		foreach ( $node->childNodes as $child ) {
			if ( $child instanceof \DOMText ) {
				$inline .= esc_html( (string) preg_replace( '/\s+/u', ' ', $child->textContent ) );
			} elseif ( $child instanceof \DOMElement ) {
				$tag = strtolower( $child->nodeName );
				if ( in_array( $tag, self::INLINE, true ) && ! $this->is_button( $child ) && ! $this->has_blocks( $child ) ) {
					$inline .= $this->inline( $child );
					continue;
				}
				$flush();
				$block = $this->element( $child, $tag, $depth );
				if ( '' !== $block ) {
					$blocks[] = $block;
				}
			}
		}
		// phpcs:enable
		$flush();
		return $blocks;
	}

	/**
	 * Converts one element.
	 *
	 * @param \DOMElement $node  Element.
	 * @param string      $tag   Lowercase tag name.
	 * @param int         $depth Nesting depth.
	 */
	private function element( \DOMElement $node, string $tag, int $depth ): string {
		if ( in_array( $tag, self::DROP, true ) ) {
			$this->skipped[ $tag ] = ( $this->skipped[ $tag ] ?? 0 ) + 1;
			return '';
		}
		if ( preg_match( '/^h([1-6])$/', $tag, $m ) ) {
			$text = $this->inline_children( $node );
			return '' === $text ? '' : $this->block( 'heading', "<$tag class=\"wp-block-heading\">$text</$tag>", '2' === $m[1] ? [] : [ 'level' => (int) $m[1] ] );
		}
		if ( 'p' === $tag && ! $this->has_blocks( $node ) ) {
			$text = $this->inline_children( $node );
			return '' === $text ? '' : $this->block( 'paragraph', "<p>$text</p>" );
		}
		if ( $this->is_button( $node ) ) {
			$text = $this->inline_text( $node );
			$href = $this->address( $node->getAttribute( 'href' ) );
			$link = '<a class="wp-block-button__link wp-element-button"' . ( '' === $href ? '' : ' href="' . $href . '"' ) . ">$text</a>";
			return '' === $text ? '' : $this->block( 'buttons', '<div class="wp-block-buttons">' . $this->block( 'button', "<div class=\"wp-block-button\">$link</div>" ) . '</div>' );
		}
		if ( 'img' === $tag ) {
			return $this->image( $node );
		}
		if ( 'ul' === $tag || 'ol' === $tag ) {
			return $this->list( $node, $tag );
		}
		if ( 'hr' === $tag ) {
			return $this->block( 'separator', '<hr class="wp-block-separator has-alpha-channel-opacity"/>' );
		}
		if ( 'pre' === $tag ) {
			return $this->block( 'preformatted', '<pre class="wp-block-preformatted">' . esc_html( $node->textContent ) . '</pre>' ); // phpcs:ignore WordPress.NamingConventions.ValidVariableName -- DOM property.
		}
		if ( 'table' === $tag ) {
			return $this->table( $node );
		}
		if ( 'blockquote' === $tag ) {
			$inner = implode( "\n\n", $this->children( $node, $depth + 1 ) );
			return '' === $inner ? '' : $this->block( 'quote', "<blockquote class=\"wp-block-quote\">$inner</blockquote>" );
		}
		return $this->container( $node, $depth );
	}

	/**
	 * Converts a wrapper: a single child stands alone, a row of similar children becomes columns, the rest a group.
	 *
	 * @param \DOMElement $node  Wrapper.
	 * @param int         $depth Nesting depth.
	 */
	private function container( \DOMElement $node, int $depth ): string {
		$blocks = $this->children( $node, $depth + 1 );
		$count  = count( $blocks );
		if ( $count < 2 ) {
			return $blocks[0] ?? '';
		}
		if ( $count <= 6 && preg_match( '/(^|[\s_-])(row|cols?|columns?|grid|cards?|flex)([\s_-]|$)/i', $node->getAttribute( 'class' ) ) ) {
			$columns = array_map( fn( string $block ): string => $this->block( 'column', "<div class=\"wp-block-column\">$block</div>" ), $blocks );
			return $this->block( 'columns', '<div class="wp-block-columns">' . implode( "\n\n", $columns ) . '</div>' );
		}
		$inner = implode( "\n\n", $blocks );
		// Wrappers inside wrappers add nothing the editor needs, so only the outer levels become groups.
		return $depth > 2 ? $inner : $this->block( 'group', "<div class=\"wp-block-group\">$inner</div>", [ 'layout' => [ 'type' => 'constrained' ] ] );
	}

	/**
	 * Converts an image. Without an absolute address it becomes an image block to fill in, with its alt text.
	 *
	 * @param \DOMElement $node Image.
	 */
	private function image( \DOMElement $node ): string {
		$src = $this->address( $node->getAttribute( 'src' ) );
		$src = preg_match( '#^https?://#', $src ) ? "src=\"$src\" " : '';
		return $this->block( 'image', "<figure class=\"wp-block-image\"><img {$src}alt=\"" . esc_attr( $node->getAttribute( 'alt' ) ) . '"/></figure>' );
	}

	/**
	 * Converts a list, including nested lists.
	 *
	 * @param \DOMElement $node List.
	 * @param string      $tag  'ul' or 'ol'.
	 */
	private function list( \DOMElement $node, string $tag ): string {
		$items = [];
		// phpcs:disable WordPress.NamingConventions.ValidVariableName -- DOM properties.
		foreach ( $node->childNodes as $child ) {
			if ( 'li' !== $child->nodeName ) {
				continue;
			}
			$text   = '';
			$nested = '';
			foreach ( $child->childNodes as $part ) {
				if ( $part instanceof \DOMElement && in_array( $part->nodeName, [ 'ul', 'ol' ], true ) ) {
					$nested .= $this->list( $part, $part->nodeName );
				} else {
					$text .= $part instanceof \DOMElement ? $this->inline( $part ) : esc_html( (string) preg_replace( '/\s+/u', ' ', $part->textContent ) );
				}
			}
			$items[] = $this->block( 'list-item', '<li>' . trim( $text ) . $nested . '</li>' );
		}
		// phpcs:enable
		return $items ? $this->block( 'list', "<$tag class=\"wp-block-list\">" . implode( "\n\n", $items ) . "</$tag>", 'ol' === $tag ? [ 'ordered' => true ] : [] ) : '';
	}

	/**
	 * Converts a table to its header and rows.
	 *
	 * @param \DOMElement $node Table.
	 */
	private function table( \DOMElement $node ): string {
		$parts = [
			'thead' => '',
			'tbody' => '',
		];
		foreach ( $node->getElementsByTagName( 'tr' ) as $row ) {
			$cells = '';
			// phpcs:disable WordPress.NamingConventions.ValidVariableName -- DOM properties.
			foreach ( $row->childNodes as $cell ) {
				if ( in_array( $cell->nodeName, [ 'td', 'th' ], true ) ) {
					$cells .= "<$cell->nodeName>" . $this->inline_children( $cell ) . "</$cell->nodeName>";
				}
			}
			$parts[ 'thead' === $row->parentNode->nodeName ? 'thead' : 'tbody' ] .= '' === $cells ? '' : "<tr>$cells</tr>";
			// phpcs:enable
		}
		$html = '';
		foreach ( array_filter( $parts ) as $part => $rows ) {
			$html .= "<$part>$rows</$part>";
		}
		return '' === $html ? '' : $this->block( 'table', "<figure class=\"wp-block-table\"><table>$html</table></figure>", [ 'hasFixedLayout' => false ] );
	}

	/**
	 * Keeps bold, italic, code, line breaks and links; drops every other tag but not its text.
	 *
	 * @param \DOMNode $node Inline element.
	 */
	private function inline( \DOMNode $node ): string {
		$tag = strtolower( $node->nodeName ); // phpcs:ignore WordPress.NamingConventions.ValidVariableName -- DOM property.
		if ( in_array( $tag, self::DROP, true ) || 'img' === $tag ) {
			$this->skipped[ $tag ] = ( $this->skipped[ $tag ] ?? 0 ) + 1;
			return '';
		}
		if ( 'br' === $tag ) {
			return '<br>';
		}
		$text = $this->inline_text( $node );
		$tag  = [
			'b' => 'strong',
			'i' => 'em',
		][ $tag ] ?? $tag;
		if ( 'a' === $tag && $node instanceof \DOMElement && '' !== trim( $text ) ) {
			$href = $this->address( $node->getAttribute( 'href' ) );
			return '' === $href ? $text : "<a href=\"$href\">$text</a>";
		}
		return in_array( $tag, [ 'strong', 'em', 'code' ], true ) && '' !== trim( $text ) ? "<$tag>$text</$tag>" : $text;
	}

	/**
	 * Inline content of a node, trimmed.
	 *
	 * @param \DOMNode $node Node.
	 */
	private function inline_children( \DOMNode $node ): string {
		return trim( $this->inline_text( $node ) );
	}

	/**
	 * Inline content of a node.
	 *
	 * @param \DOMNode $node Node.
	 */
	private function inline_text( \DOMNode $node ): string {
		$text = '';
		// phpcs:disable WordPress.NamingConventions.ValidVariableName -- DOM properties.
		foreach ( $node->childNodes as $child ) {
			$text .= $child instanceof \DOMElement ? $this->inline( $child ) : ( $child instanceof \DOMText ? esc_html( (string) preg_replace( '/\s+/u', ' ', $child->textContent ) ) : '' );
		}
		// phpcs:enable
		return $text;
	}

	/**
	 * Whether an element is a button or a link styled as one.
	 *
	 * @param \DOMElement $node Element.
	 */
	private function is_button( \DOMElement $node ): bool {
		$tag = strtolower( $node->nodeName ); // phpcs:ignore WordPress.NamingConventions.ValidVariableName -- DOM property.
		return 'button' === $tag || ( 'a' === $tag && preg_match( '/(^|[\s_-])(btn|button)/i', $node->getAttribute( 'class' ) ) );
	}

	/**
	 * Whether an element contains something that needs its own block.
	 *
	 * @param \DOMElement $node Element.
	 */
	private function has_blocks( \DOMElement $node ): bool {
		foreach ( $node->getElementsByTagName( '*' ) as $child ) {
			if ( ! in_array( strtolower( $child->nodeName ), array_merge( self::INLINE, self::DROP ), true ) || $this->is_button( $child ) ) { // phpcs:ignore WordPress.NamingConventions.ValidVariableName -- DOM property.
				return true;
			}
		}
		return false;
	}

	/**
	 * Makes an address absolute and safe.
	 *
	 * @param string $url Address from the page.
	 */
	private function address( string $url ): string {
		$url = trim( $url );
		if ( '' === $url || str_starts_with( $url, 'data:' ) ) {
			return '';
		}
		if ( '' !== $this->base && ! preg_match( '/^(#|[a-z][a-z0-9+.-]*:)/i', $url ) ) {
			$url = \WP_Http::make_absolute_url( $url, $this->base );
		}
		return esc_url( $url );
	}

	/**
	 * Wraps markup in block comments.
	 *
	 * @param string               $name  Core block name.
	 * @param string               $html  Inner HTML.
	 * @param array<string, mixed> $attrs Block attributes.
	 */
	private function block( string $name, string $html, array $attrs = [] ): string {
		$this->made[ $name ] = ( $this->made[ $name ] ?? 0 ) + 1;
		return "<!-- wp:$name " . ( $attrs ? serialize_block_attributes( $attrs ) . ' ' : '' ) . "-->\n$html\n<!-- /wp:$name -->";
	}
}

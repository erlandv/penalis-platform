<?php
/**
 * Public writer guide template (`/panduan/`).
 *
 * Uses the active theme's header and footer so the guide keeps the site's
 * navigation and branding while giving the documentation layout full width
 * without conflicting sidebars.
 *
 * A theme may override this by adding `penalis-writer-guide.php`.
 *
 * @package Penalis_Platform
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

get_header();
?>
<div class="penalis-guide-shell">
	<?php
	while ( have_posts() ) :
		the_post();
		the_content();
	endwhile;
	?>
</div>
<?php
get_footer();

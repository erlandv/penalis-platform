/**
 * Lightweight interactive controller for the public writer guide (`/panduan/`).
 *
 * Handles instant client-side topic filtering, active-section scrollspy on the
 * sticky Table of Contents, copyable section anchor links, and opening target
 * FAQ accordions when arriving via a URL hash.
 */
( function () {
	'use strict';

	function initGuide( root ) {
		var searchInput = root.querySelector( '[data-guide-search]' );
		var clearBtn    = root.querySelector( '[data-guide-search-clear]' );
		var resetBtn    = root.querySelector( '[data-guide-search-reset]' );
		var statusEl    = root.querySelector( '[data-guide-search-status]' );
		var emptyEl     = root.querySelector( '[data-guide-empty]' );
		var sections    = Array.prototype.slice.call( root.querySelectorAll( '[data-guide-section]' ) );
		var items       = Array.prototype.slice.call( root.querySelectorAll( '[data-guide-item]' ) );
		var tocLinks    = Array.prototype.slice.call( root.querySelectorAll( '[data-guide-toc-link]' ) );
		var anchorBtns  = Array.prototype.slice.call( root.querySelectorAll( '[data-copy-anchor]' ) );

		function normalize( text ) {
			return String( text || '' ).toLowerCase().replace( /\s+/g, ' ' ).trim();
		}

		function applySearch() {
			if ( ! searchInput ) {
				return;
			}

			var query = normalize( searchInput.value );
			if ( clearBtn ) {
				clearBtn.hidden = '' === query;
			}

			if ( '' === query ) {
				items.forEach( function ( item ) {
					item.hidden = false;
				} );
				sections.forEach( function ( section ) {
					section.hidden = false;
				} );
				if ( emptyEl ) {
					emptyEl.hidden = true;
				}
				if ( statusEl ) {
					statusEl.textContent = '';
				}
				return;
			}

			var terms   = query.split( ' ' ).filter( Boolean );
			var matches = 0;

			items.forEach( function ( item ) {
				var haystack = normalize(
					( item.getAttribute( 'data-keywords' ) || '' ) + ' ' + ( item.textContent || '' )
				);
				var matched  = terms.every( function ( term ) {
					return haystack.indexOf( term ) !== -1;
				} );

				item.hidden = ! matched;
				if ( matched ) {
					matches += 1;
					if ( 'DETAILS' === item.tagName ) {
						item.open = true;
					}
				}
			} );

			sections.forEach( function ( section ) {
				var visibleInSection = section.querySelectorAll( '[data-guide-item]:not([hidden])' ).length;
				section.hidden       = 0 === visibleInSection;
			} );

			if ( emptyEl ) {
				emptyEl.hidden = matches > 0;
			}
			if ( statusEl ) {
				statusEl.textContent = matches > 0
					? 'Menampilkan ' + matches + ' topik yang cocok dengan "' + searchInput.value.trim() + '".'
					: 'Tidak ada topik yang cocok dengan "' + searchInput.value.trim() + '".';
			}
		}

		if ( searchInput ) {
			searchInput.addEventListener( 'input', applySearch );
			searchInput.addEventListener( 'keydown', function ( event ) {
				if ( 'Escape' === event.key && '' !== searchInput.value ) {
					searchInput.value = '';
					applySearch();
				}
			} );
		}

		function resetSearch() {
			if ( ! searchInput ) {
				return;
			}
			searchInput.value = '';
			applySearch();
			searchInput.focus();
		}

		if ( clearBtn ) {
			clearBtn.addEventListener( 'click', resetSearch );
		}
		if ( resetBtn ) {
			resetBtn.addEventListener( 'click', resetSearch );
		}

		// Copy deep-link anchor for sharing specific instructions with writers.
		anchorBtns.forEach( function ( btn ) {
			var labelEl = btn.querySelector( 'span' );
			var defaultText = labelEl ? labelEl.textContent : 'Salin tautan';
			var timer = null;

			btn.addEventListener( 'click', function () {
				var id = btn.getAttribute( 'data-copy-anchor' ) || '';
				if ( ! id ) {
					return;
				}

				var url = window.location.origin + window.location.pathname + '#' + id;
				if ( window.history && typeof window.history.replaceState === 'function' ) {
					window.history.replaceState( null, '', '#' + id );
				}

				function markCopied() {
					btn.classList.add( 'is-copied' );
					if ( labelEl ) {
						labelEl.textContent = 'Tersalin';
					}
					if ( timer ) {
						window.clearTimeout( timer );
					}
					timer = window.setTimeout( function () {
						btn.classList.remove( 'is-copied' );
						if ( labelEl ) {
							labelEl.textContent = defaultText;
						}
					}, 1800 );
				}

				if ( navigator.clipboard && typeof navigator.clipboard.writeText === 'function' ) {
					navigator.clipboard.writeText( url ).then( markCopied ).catch( markCopied );
				} else {
					var area = document.createElement( 'textarea' );
					area.value = url;
					area.setAttribute( 'readonly', '' );
					area.style.position = 'fixed';
					area.style.opacity = '0';
					document.body.appendChild( area );
					area.select();
					try {
						document.execCommand( 'copy' );
					} catch ( err ) {
						// Ignore clipboard fallback errors.
					}
					document.body.removeChild( area );
					markCopied();
				}
			} );
		} );

		// Open target FAQ <details> if arriving via `#faq-...` hash.
		function syncHashAccordion() {
			var hash = window.location.hash ? window.location.hash.slice( 1 ) : '';
			if ( ! hash ) {
				return;
			}
			var target = document.getElementById( hash );
			if ( target && 'DETAILS' === target.tagName ) {
				target.open = true;
			}
		}

		syncHashAccordion();
		window.addEventListener( 'hashchange', syncHashAccordion );

		// Highlight active section in sticky TOC and mobile pill strip.
		function setActiveSection( activeId ) {
			tocLinks.forEach( function ( link ) {
				var isMatch = link.getAttribute( 'data-guide-toc-link' ) === activeId;
				link.classList.toggle( 'is-active', isMatch );
				if ( isMatch ) {
					link.setAttribute( 'aria-current', 'true' );
				} else {
					link.removeAttribute( 'aria-current' );
				}
			} );
		}

		if ( sections.length > 0 ) {
			setActiveSection( sections[0].id );
		}

		if ( 'IntersectionObserver' in window && sections.length > 0 ) {
			var observer = new IntersectionObserver(
				function ( entries ) {
					entries.forEach( function ( entry ) {
						if ( entry.isIntersecting && entry.target.id ) {
							setActiveSection( entry.target.id );
						}
					} );
				},
				{
					rootMargin: '-18% 0px -68% 0px',
					threshold: 0,
				}
			);

			sections.forEach( function ( section ) {
				observer.observe( section );
			} );
		}
	}

	function boot() {
		var roots = document.querySelectorAll( '[data-penalis-guide]' );
		Array.prototype.forEach.call( roots, initGuide );
	}

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', boot );
	} else {
		boot();
	}
} )();

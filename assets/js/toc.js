(function () {
  'use strict';

  var containers = document.querySelectorAll('[data-penalis-toc="1"]');
  if (!containers.length) {
    return;
  }

  var prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setExpanded(nav, button, body, expanded) {
    nav.classList.toggle('is-expanded', expanded);
    nav.classList.toggle('is-collapsed', !expanded);
    button.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    body.hidden = !expanded;

    var labelEl = button.querySelector('.penalis-toc__toggle-label');
    if (labelEl) {
      var showLabel = button.getAttribute('data-label-show') || 'Tampilkan';
      var hideLabel = button.getAttribute('data-label-hide') || 'Sembunyikan';
      labelEl.textContent = expanded ? hideLabel : showLabel;
    }
  }

  for (var i = 0; i < containers.length; i += 1) {
    (function (nav) {
      var toggle = nav.querySelector('.penalis-toc__toggle');
      var body = nav.querySelector('.penalis-toc__body');
      var smooth = nav.getAttribute('data-penalis-toc-smooth') === '1';

      if (toggle && body) {
        toggle.addEventListener('click', function () {
          var isExpanded = toggle.getAttribute('aria-expanded') === 'true';
          setExpanded(nav, toggle, body, !isExpanded);
        });
      }

      var links = nav.querySelectorAll('a.penalis-toc__link[href^="#"]');
      for (var j = 0; j < links.length; j += 1) {
        links[j].addEventListener('click', function (event) {
          if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          ) {
            return;
          }

          var href = event.currentTarget.getAttribute('href');
          if (!href || href.length < 2) {
            return;
          }

          var targetId = href.slice(1);
          var target = document.getElementById(targetId);
          if (!target) {
            return;
          }

          event.preventDefault();

          if (!target.hasAttribute('tabindex')) {
            target.setAttribute('tabindex', '-1');
          }
          if (typeof target.focus === 'function') {
            try {
              target.focus({ preventScroll: true });
            } catch (e) {
              // Ignore browsers that do not accept focus options.
            }
          }

          target.scrollIntoView({
            behavior: smooth && !prefersReducedMotion ? 'smooth' : 'auto',
            block: 'start'
          });
        });
      }
    })(containers[i]);
  }
})();

---
layout: page
permalink: /publications/
title: Publications
nav: true
nav_order: 1
---

<!-- _pages/publications.md -->

<!-- Bibsearch Feature -->

{% comment %} The filter box appears once the list is long enough to need it. {% endcomment %}
{% capture publication_count %}{% bibliography_count %}{% endcapture %}
{% assign publication_count = publication_count | strip | plus: 0 %}
{% if publication_count > 6 %}
{% include bib_search.liquid %}
{% endif %}

<div class="publications publications--by-year">

{% bibliography %}

</div>

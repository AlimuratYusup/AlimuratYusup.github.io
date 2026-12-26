---
layout: default
permalink: /blog/
title: Blog
nav: true
nav_order: 2
pagination:
  enabled: true
  collection: posts
  permalink: /page/:num/
  per_page: 10
  sort_field: date
  sort_reverse: true
  trail:
    before: 1 # The number of links before the current page
    after: 3 # The number of links after the current page
---

<div class="post blog-index">
  <header class="post-header">
    <h1 class="post-title">{{ site.blog_name | default: page.title }}</h1>
    <a class="feed-link" href="{{ '/feed.xml' | relative_url }}" title="Subscribe by RSS">
      {%- include icon.liquid name='rss' -%}
      <span>RSS</span>
    </a>
    {% if site.blog_description %}
      <p class="post-description">{{ site.blog_description }}</p>
    {% endif %}
  </header>

{% if page.pagination.enabled and paginator %}
{% assign postlist = paginator.posts %}
{% else %}
{% assign postlist = site.posts %}
{% endif %}

{% if postlist.size > 0 %}

<ul class="entry-list">
{% for post in postlist %}
{% include post_entry.liquid post=post %}
{% endfor %}
</ul>
{% if page.pagination.enabled %}
{% include pagination.liquid %}
{% endif %}
{% else %}
<p class="empty-state">No posts yet. New writing will appear here.</p>
{% endif %}

</div>

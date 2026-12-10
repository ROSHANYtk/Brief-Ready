<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="2.0" xmlns:html="http://www.w3.org/1999/xhtml" xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
<xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
<xsl:template match="/">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
<title>XML Sitemap — BriefReady</title>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, "Inter Tight", sans-serif; background: #08080a; color: #f4f1ec; padding: 40px 20px; line-height: 1.6; }
.container { max-width: 1000px; margin: 0 auto; }
header { border-bottom: 1px solid rgba(255,120,10,0.15); padding-bottom: 24px; margin-bottom: 32px; }
h1 { font-size: 32px; font-weight: 600; letter-spacing: -0.02em; color: #ff780a; margin-bottom: 8px; }
.desc { color: #a9a59e; font-size: 14px; }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 32px; }
.stat { background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; padding: 16px; }
.stat-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #a9a59e; margin-bottom: 4px; }
.stat-value { font-size: 24px; font-weight: 600; color: #ff780a; }
table { width: 100%; border-collapse: collapse; background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; overflow: hidden; }
thead { background: rgba(255,255,255,0.04); }
th { text-align: left; padding: 12px 16px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #a9a59e; font-weight: 600; }
td { padding: 12px 16px; border-top: 1px solid rgba(255,255,255,0.04); }
td a { color: #ff780a; text-decoration: none; word-break: break-all; }
td a:hover { text-decoration: underline; }
.priority { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; }
.priority-high { background: rgba(255,120,10,0.15); color: #ff780a; }
.priority-medium { background: rgba(255,255,255,0.08); color: #a9a59e; }
.priority-low { background: rgba(255,255,255,0.04); color: #6b6866; }
.changefreq { font-size: 12px; color: #a9a59e; }
</style>
</head>
<body>
<div class="container">
<header>
<h1>XML Sitemap</h1>
<p class="desc">This sitemap helps search engines discover and index the pages on briefready.com</p>
</header>

<div class="stats">
<div class="stat">
<div class="stat-label">Total URLs</div>
<div class="stat-value"><xsl:value-of select="count(sitemap:urlset/sitemap:url)"/></div>
</div>
<div class="stat">
<div class="stat-label">Last Modified</div>
<div class="stat-value" style="font-size: 14px; margin-top: 6px;">Auto-generated</div>
</div>
</div>

<table>
<thead>
<tr>
<th style="width: 55%;">URL</th>
<th style="width: 20%;">Change Frequency</th>
<th style="width: 25%;">Priority</th>
</tr>
</thead>
<tbody>
<xsl:for-each select="sitemap:urlset/sitemap:url">
<tr>
<td><a href="{sitemap:loc}"><xsl:value-of select="sitemap:loc"/></a></td>
<td class="changefreq"><xsl:value-of select="sitemap:changefreq"/></td>
<td>
<xsl:choose>
<xsl:when test="number(sitemap:priority) &gt;= 0.8">
<span class="priority priority-high"><xsl:value-of select="sitemap:priority"/></span>
</xsl:when>
<xsl:when test="number(sitemap:priority) &gt;= 0.5">
<span class="priority priority-medium"><xsl:value-of select="sitemap:priority"/></span>
</xsl:when>
<xsl:otherwise>
<span class="priority priority-low"><xsl:value-of select="sitemap:priority"/></span>
</xsl:otherwise>
</xsl:choose>
</td>
</tr>
</xsl:for-each>
</tbody>
</table>
</div>
</body>
</html>
</xsl:template>
</xsl:stylesheet>

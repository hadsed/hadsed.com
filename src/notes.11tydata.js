// While Notes has no notes, /notes/ is a "Nothing here yet" page. Google files an empty page as
// thin ("Crawled - currently not indexed") and it dilutes the sitemap, so keep it noindex and out
// of the sitemap until the first note is published. It turns back on by itself.
export default {
  eleventyComputed: {
    noindex: (data) => !(data.site && data.site.notes && data.site.notes.length),
  },
};

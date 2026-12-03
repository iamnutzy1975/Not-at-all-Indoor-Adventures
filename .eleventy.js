const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

module.exports = function (eleventyConfig) {
  // Static files copied as-is to _site
  eleventyConfig.addPassthroughCopy("src/assets");


  // ---- Filters -------------------------------------------------------------
  // "February 11, 2026"
  eleventyConfig.addFilter("readableDate", (date) =>
    new Date(date).toLocaleDateString("en-CA", {
      year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
    })
  );
  // "2026-02-11"
  eleventyConfig.addFilter("isoDate", (date) => new Date(date).toISOString().slice(0, 10));
  // "Feb 11"
  eleventyConfig.addFilter("monthDay", (date) =>
    new Date(date).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" })
  );
  eleventyConfig.addFilter("yearOf", (date) => new Date(date).getUTCFullYear());
  eleventyConfig.addFilter("year", () => new Date().getFullYear());
  eleventyConfig.addFilter("monthName", (n) => MONTHS[n - 1]);
  // Turn a list of month numbers into "May–Sep" style ranges: [4,5,6,10,11] -> "Apr–Jun, Oct–Nov"
  eleventyConfig.addFilter("monthRanges", (months = []) => {
    if (months.length === 12) return "Year-round";
    const sorted = [...months].sort((a, b) => a - b);
    const ranges = [];
    for (const m of sorted) {
      const last = ranges[ranges.length - 1];
      if (last && m === last[1] + 1) last[1] = m;
      else ranges.push([m, m]);
    }
    return ranges
      .map(([a, b]) => (a === b ? MONTHS[a - 1] : `${MONTHS[a - 1]}–${MONTHS[b - 1]}`))
      .join(", ");
  });
  // Absolute URL for canonical / og tags
  eleventyConfig.addFilter("absoluteUrl", (path, base) => new URL(path, base).href);
  // Telephone link: "+1 (587) 984-1625" -> "+15879841625"
  eleventyConfig.addFilter("telHref", (phone) => phone.replace(/[^\d+]/g, ""));

  // ---- Collections ---------------------------------------------------------
  eleventyConfig.addCollection("species", (api) =>
    api.getFilteredByGlob("src/species/*.md").sort((a, b) => a.data.order - b.data.order)
  );
  eleventyConfig.addCollection("reports", (api) =>
    api.getFilteredByGlob("src/reports/*.md").sort((a, b) => b.date - a.date)
  );

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    templateFormats: ["md", "njk"],
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
};

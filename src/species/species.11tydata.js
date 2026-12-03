module.exports = {
  layout: "layouts/species.njk",
  eleventyComputed: {
    permalink: (data) => `/${data.location}/${data.slug}/`,
  },
};

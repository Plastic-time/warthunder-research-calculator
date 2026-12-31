// cheerio-select 2 and css-select 5 still use the isTag export removed in domutils 4.
module.exports = { ...require('domutils-core'), isTag: require('domhandler').isTag };

// We Tried TLS (LNReader and Nekori): the official plugin marks locked chapters with a 🔒 but
// cannot hide them (2 to 50 locked in 5 of 8 popular novels, 2026-12-03). The
// build adds the repository's "Hide locked chapters"
// setting.
module.exports = {
  id: 'wetriedtlsp',
  name: 'We Tried TLS (LNReader and Nekori)',
  version: '1.0.0',
  lang: 'English',
  official: 'plugins/english/wetriedtls.ts',
  edits: [],
};

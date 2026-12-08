// Every year that has an order page, newest first.
// To add a year: copy src/years/<year>/ and <year>/index.html, then add it here
// and to the build inputs in vite.config.js.
import y2027 from './2027/config.js';
import y2026 from './2026/config.js';

export default [y2027, y2026];

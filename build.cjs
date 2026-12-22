const fs = require("node:fs");
const html = fs
  .readFileSync("index.html", "utf8")
  .replace(
    /<script src="(art|skills|combat|game)\.js"><\/script>/g,
    (_, name) =>
      "<script>\n" + fs.readFileSync(name + ".js", "utf8") + "\n</script>",
  );
fs.writeFileSync("windbell.html", html);

// The shop's content is one JSON file. It is always replaced as a whole,
// and the version before it is kept beside it.
const fs = require('fs');
const path = require('path');
const { checkContent } = require('./validate');

/** After a repair, version numbers jump. A page opened before it cannot save over newer work. */
const REPAIR_JUMP = 1000;

function readFile(file) {
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { ...checkContent(saved), rev: Number.isInteger(saved.rev) ? saved.rev : 1 };
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(`${file} cannot be used: ${error.message}`);
    return null;
  }
}

function openContentStore({ dataFolder, firstContentFile }) {
  const file = path.join(dataFolder, 'content.json');
  const previousFile = `${file}.previous`;

  function write(content) {
    const newFile = `${file}.new`;
    fs.writeFileSync(newFile, JSON.stringify(content, null, 1));
    if (fs.existsSync(file)) fs.copyFileSync(file, previousFile);
    fs.renameSync(newFile, file);
  }

  /** The file is missing or damaged: use the last good version, or the first content of a new shop. */
  function recover() {
    const isNewShop = !fs.existsSync(file) && !fs.existsSync(previousFile);
    if (fs.existsSync(file)) fs.renameSync(file, `${file}.damaged-${Date.now()}`);

    const previous = readFile(previousFile);
    if (previous) {
      console.error('The last good version is in use again.');
      return { ...previous, rev: previous.rev + REPAIR_JUMP };
    }
    if (isNewShop) return readFile(firstContentFile);
    throw new Error(
      `No saved version can be read. Look in ${dataFolder}. To begin again with the first content, start with an empty folder.`,
    );
  }

  fs.mkdirSync(dataFolder, { recursive: true });
  let content = readFile(file);
  const repaired = !content;
  if (repaired) {
    content = recover();
    write(content);
  }
  let previous = readFile(previousFile);

  return {
    /** True when this start could not use the newest file. */
    repaired,

    current: () => content,

    /** The content in use, and the version kept beside it. */
    versions: () => [content, previous].filter(Boolean),

    /** Saves checked content. Returns null when someone else saved after this copy was read. */
    save(checked, basedOnRev) {
      if (basedOnRev !== content.rev) return null;
      const next = { ...checked, rev: content.rev + 1 };
      write(next);
      previous = content;
      content = next;
      return content;
    },
  };
}

module.exports = { openContentStore };

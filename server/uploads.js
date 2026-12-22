// Pictures that the owner adds. A file is named after its content, so it never changes.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { HttpError } = require('./http');

const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPG_START = Buffer.from([0xff, 0xd8, 0xff]);

const startsWith = (bytes, start) => bytes.subarray(0, start.length).equals(start);

/** Looks at the bytes, not at the name, which could say anything. */
function pictureType(bytes) {
  if (startsWith(bytes, PNG_START)) return 'png';
  if (startsWith(bytes, JPG_START)) return 'jpg';
  const isWebp = bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP';
  return isWebp ? 'webp' : null;
}

function openUploads(dataFolder) {
  const folder = path.join(dataFolder, 'uploads');
  fs.mkdirSync(folder, { recursive: true });
  return {
    /** Returns the address of the picture, such as uploads/0f3c….webp */
    save(bytes) {
      const type = pictureType(bytes);
      if (!type) throw new HttpError(400, 'Use a JPG, PNG or WebP picture.');
      const id = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 32);
      fs.writeFileSync(path.join(folder, `${id}.${type}`), bytes);
      return `uploads/${id}.${type}`;
    },
    pathOf: (name) => path.join(folder, name),
  };
}

module.exports = { openUploads };

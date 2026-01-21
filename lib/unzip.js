const { Parse } = require("unzipper");
const { createWriteStream, statSync, mkdirSync } = require("fs");

const Types = { Directory: "Directory", File: "File" };

const exists = (path) => {
  try {
    return !!statSync(path);
  } catch (e) {
    return false;
  }
};

const unzip = (pipe, path) => {
  const stream = pipe.pipe(Parse());

  return new Promise((resolve, reject) => {
    stream.on("entry", (entry) => {
      const localPath = `${path}/${entry.path}`;
      if (entry.type === Types.Directory) {
        if (!exists(localPath)) {
          mkdirSync(localPath);
        }

        return;
      }
      const writeStream = createWriteStream(localPath);
      return entry.pipe(writeStream);
    });
    stream.on("finish", () => {
      resolve();
    });
    stream.on("error", (error) => {
      reject(error);
    });
  });
};

module.exports = { unzip };

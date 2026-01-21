const { createGunzip } = require("zlib");
const tar = require("tar");
const { pipeline } = require("stream");
const { promisify } = require("util");
const fs = require("fs");

const unzip = async (pipe, path, options) => {
  const streamPipeline = promisify(pipeline);

  await streamPipeline(
    pipe,
    createGunzip(),
    tar.extract({
      cwd: path,
    }),
  );

  const extractedRootFolder = fs
    .readdirSync(path)
    .find((file) => fs.statSync(`${path}/package`).isDirectory());
  if (extractedRootFolder) {
    fs.renameSync(`${path}/package`, `${path}/${options.packageName}`);
  }
};

module.exports = { unzip };

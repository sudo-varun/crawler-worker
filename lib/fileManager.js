const path = require("path");
const slash = require("slash");
const fs = require("fs/promises");

class FileManager {
  constructor(root) {
    this.root = slash(root);
  }

  #getFolderPath(folder) {
    return folder === this.root ? folder : slash(path.join(this.root, folder));
  }

  async init() {
    const { exists } = await this.folderStatus(this.root);
    if (!exists) {
      await fs.mkdir(this.root);
    }
  }

  async save(name, data) {
    await this.init();

    await fs.writeFile(`${this.root}/${name}`, data);
  }

  async import(name) {
    const folder = slash(path.relative(__dirname, this.root));

    return await import(`${folder}/${name}`);
  }

  async folderStatus(folder) {
    const result = {};
    const folderPath = this.#getFolderPath(folder);

    try {
      result.exists = !!(await fs.stat(folderPath));
    } catch (e) {
      result.exists = false;
    }
    if (result.exists) {
      const files = await fs.readdir(folderPath);
      result.empty = files.length === 0;
    }

    return result;
  }

  async folderCleanup(folder) {
    const pathState = await this.folderStatus(folder);
    if (!pathState.exists) {
      return;
    }

    const folderPath = this.#getFolderPath(folder);

    if (!pathState.empty) {
      for (const file of await fs.readdir(folderPath)) {
        await fs.unlink(path.join(folder, file));
      }
    }

    await fs.rmdir(folderPath);
  }
}

module.exports = FileManager;

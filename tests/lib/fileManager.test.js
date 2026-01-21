const { expect } = require("@jest/globals");

describe('FileManager', () => {
  let fs;
  let FileManager;

  beforeEach(() => {
    fs = require('fs/promises');
    FileManager = require("../../lib/fileManager");
    jest.mock('fs/promises');
  });

  afterEach(() => {
    jest.resetModules();
  });

  describe('contructor', () => {
    const FileManager = require("../../lib/fileManager");

    test('When path in windows format, root is set to linux format', () => {
      expect.assertions(1);
      const sut = new FileManager('c:\\test');
      expect(sut.root).toBe('c:/test');
    });
  });

  describe('save', () => {
    test('When root folder doesn"t exist, creates one', async () => {
      const fs = require('fs/promises');
      const FileManager = require("../../lib/fileManager");
      jest.mock('fs/promises');
      const mkdirSpy = jest.spyOn(fs, 'mkdir');
      const writeFileSpy = jest.spyOn(fs, 'writeFile');


      const testData = 'test data';
      const testFolder = 'c:/test';
      const testFile = 'test.txt';

      const sut = new FileManager('c:\\test');
      sut.folderStatus = jest.fn(async () => { return { exists: false } });

      expect.assertions(3);

      await sut.save(testFile, testData);

      expect(sut.folderStatus).toHaveBeenCalledWith(testFolder);
      expect(mkdirSpy).toBeCalledWith(testFolder);
      expect(writeFileSpy).toBeCalledWith(`${testFolder}/${testFile}`, testData);
    });

    test('When root folder exists, just saves file', async () => {
      const mkdirSpy = jest.spyOn(fs, 'mkdir');
      const writeFileSpy = jest.spyOn(fs, 'writeFile');
      const testData = 'test data';
      const testFolder = 'c:/test';
      const testFile = 'test.txt';

      const sut = new FileManager('c:\\test');
      sut.folderStatus = jest.fn(async () => { return { exists: true } });

      expect.assertions(3);

      await sut.save(testFile, testData);

      expect(sut.folderStatus).toHaveBeenCalledWith(testFolder);
      expect(mkdirSpy).not.toBeCalled();
      expect(writeFileSpy).toBeCalledWith(`${testFolder}/${testFile}`, testData);
    });
  });

  describe('folderStatus', () => {
    test('When folder exists and contains files, returns exists = true & empty = false', async () => {
      fs.stat = jest.fn(async () => { return true; });
      fs.readdir = jest.fn(async () => { return ['1.txt', '2.txt'] });
      const testFolder = 'c:/test';
      
      sut = new FileManager(testFolder);
      expect.assertions(2);

      const result = await sut.folderStatus(testFolder);
      expect(result.exists).toBeTruthy();
      expect(result.empty).toBeFalsy();
    });

    test('When folder exists and is empty, returns exists = true & empty = true', async () => {
      const testFolder = 'c:/test';
      fs.stat = jest.fn(async () => { return true; });
      fs.readdir = jest.fn(async () => { return [] });
      
      sut = new FileManager(testFolder);
      expect.assertions(2);

      const result = await sut.folderStatus(testFolder);
      expect(result.exists).toBeTruthy();
      expect(result.empty).toBeTruthy();
    });
  });

  describe('folderCleanup', () => {
    test('When folder does not exists, does nothing', async () => {
      const testFolder = 'c:/test';
      const unlinkSpy = jest.spyOn(fs, 'unlink');
      const rmdirSpy = jest.spyOn(fs, 'rmdir');
      
      sut = new FileManager(testFolder);
      sut.folderStatus = jest.fn(async () => { return { exists: false } });
      expect.assertions(2);

      await sut.folderCleanup(testFolder);
      expect(unlinkSpy).not.toBeCalled();
      expect(rmdirSpy).not.toBeCalled();
    });

    test('When folder exists and is empty, just removes the folder', async () => {
      const testFolder = 'c:/test';
      const unlinkSpy = jest.spyOn(fs, 'unlink');
      const rmdirSpy = jest.spyOn(fs, 'rmdir');
      fs.readdir = jest.fn(async () => { return [] });
      
      sut = new FileManager(testFolder);
      sut.folderStatus = jest.fn(async () => { return { exists: true } });
      expect.assertions(2);

      await sut.folderCleanup(testFolder);
      expect(unlinkSpy).not.toBeCalled();
      expect(rmdirSpy).toBeCalledWith(testFolder);
    });

    test('When folder exists and contains files, removes files, then the folder itself', async () => {
      const testFolder = 'c:/test';
      const unlinkSpy = jest.spyOn(fs, 'unlink');
      const rmdirSpy = jest.spyOn(fs, 'rmdir');
      const files = ['1', '2', '3'];
      fs.readdir = jest.fn(async () => { return files });
      
      sut = new FileManager(testFolder);
      sut.folderStatus = jest.fn(async () => { return { exists: true, empty: false } });
      expect.assertions(2);

      await sut.folderCleanup(testFolder);
      expect(unlinkSpy).toBeCalledTimes(files.length);
      expect(rmdirSpy).toBeCalledWith(testFolder);
    });
  });
});

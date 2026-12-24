'use strict';

const { execFile } = require('child_process');
const fs = require('fs-extra');

exports.initReboot = async (file) => {
  let exists = await fs.pathExists(file);

  return new Promise((resolve, reject) => {
    if (exists) {
      execFile('sh', [file], (error, stdout, stderr) => {
        if (error && error.code > 0) return reject(error);

        resolve(stdout ? stdout : stderr);
      });
    } else {
      reject(new Error(`File does not exist: ${file}`));
    }
  });
};

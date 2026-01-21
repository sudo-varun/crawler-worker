class Storage {
  listings = [];
  resultValues = new Map();

  async pushData(data) { 
    this.listings.push(...data); 
  };

  async setValue(key, value) { 
    this.resultValues.set(key, value); 
  };

  async getValue(key) {
    if (!this.resultValues.has(key)) {
      return null;
    }

    return this.resultValues.get(key);
  }
}

module.exports = Storage;
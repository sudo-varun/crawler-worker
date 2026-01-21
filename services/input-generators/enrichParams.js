const human = require('humanparser');

async function enrichParams(listingOptout) {
  const params = JSON.parse(listingOptout.params);
  const name = human.parseName(params.name);
  params.first_name = name.firstName;
  params.last_name = name.lastName;
  params.middle_name = name.middleName;
  params.dob = await listingOptout.getDatasheetDob();

  params.age = params.age ?? undefined;

  if (params.address) {
    const address = parseAddress(params.address);
    params.city = address.city;
    params.state = address.state;
  }
  return params;
}

function parseAddress(value) {
  const result = {};

  const parts = value.split(',').filter((part) => part.trim());
  if (parts.length === 0) {
    return result;
  }
  if (parts.length >= 1) {
    result.city = parts.shift().trim();
  }
  if (parts.length >= 1) {
    result.state = parts[0].trim().split(' ').shift().trim();
  }

  return result;
}

module.exports = { enrichParams };
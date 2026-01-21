#!/bin/bash

# Parse package.json and get all dependencies that start with @Abine
packages=$(jq -r '.dependencies | keys[] | select(startswith("@Abine"))' package.json)

# Iterate over each package
while IFS= read -r package
do
  # Remove quotes from package name
  package=$(echo $package | tr -d '"')

  # Extract the tag from package.json
  tag=$(jq -r ".dependencies[\"$package\"]" package.json)

  # Remove quotes from tag
  tag=$(echo $tag | tr -d '"')

  # Run npm install for the package with the extracted tag
  npm install "$package@$tag"
done <<< "$packages"
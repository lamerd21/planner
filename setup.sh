#!/bin/bash
set -eu
mkdir -p "${SDK:-../sdk}"
cd "${SDK:-../sdk}"
fetch(){
  if [ ! -f "$2" ]; then
    curl -fsSL "$1" -o "$2.part"
    mv "$2.part" "$2"
  fi
}
fetch https://dl.google.com/android/repository/build-tools_r35_linux.zip build-tools_r35_linux.zip
fetch https://dl.google.com/android/repository/platform-35_r02.zip platform-35_r02.zip
fetch https://repo.maven.apache.org/maven2/org/eclipse/jdt/ecj/3.38.0/ecj-3.38.0.jar ecj-3.38.0.jar
sha256sum -c - <<'HASH'
bd3a4966912eb8b30ed0d00b0cda6b6543b949d5ffe00bea54c04c81e1561d88  build-tools_r35_linux.zip
0988cacad01b38a18a47bac14a0695f246bc76c1b06c0eeb8eb0dc825ab0c8e0  platform-35_r02.zip
97c566b120009c203a2fc8b291f4a9adbc171cf1ccb70f06f6b4e1828c00ce8e  ecj-3.38.0.jar
HASH
unzip -qo build-tools_r35_linux.zip
unzip -qo platform-35_r02.zip

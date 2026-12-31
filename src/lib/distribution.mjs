const repository='https://github.com/skdevforge/dev-atlas'
const version=import.meta.env?.VITE_DEVATLAS_DESKTOP_VERSION || '0.3.9'
const release=repository+'/releases/tag/v'+version
const releaseAssets=repository+'/releases/download/v'+version+'/'
export const desktopRelease=Object.freeze({version,release,installer:releaseAssets+'DevAtlas.Setup.'+version+'.exe',checksums:releaseAssets+'SHA256SUMS.txt'})
export const terminalVersion='0.3.9'
export const terminalFilename='devatlas-cli-'+terminalVersion+'.tgz'
export const terminalPreview=import.meta.env?.VITE_DEVATLAS_CLI_PREVIEW !== 'false'
export const terminalPackage='https://skdevforge.github.io/dev-atlas/downloads/devatlas-cli-'+terminalVersion+(terminalPreview?'-preview':'')+'.tgz'
export const terminalChecksum=terminalPackage+'.sha256'
export const terminalInstall='npm install -g '+(terminalPreview?terminalPackage:'@skdevforge/devatlas-cli@'+terminalVersion)

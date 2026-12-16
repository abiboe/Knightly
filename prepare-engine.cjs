const {createHash}=require('node:crypto')
const {readFileSync,writeFileSync}=require('node:fs')
const {join}=require('node:path')

const assets={
  js:'e0e7d840d43fdd3070ff90390573dc75f89ff36798ac94b9daf1e5a83343fd08',
  wasm:'991bede2f253ebb08ff01fcc48270f4b9c8e66b12d5bd5f8d6f52eb3e3b3a740'
}
for(const [ext,hash] of Object.entries(assets)){
  const file='stockfish-19-single.'+ext
  const bytes=readFileSync(join(__dirname,'node_modules','stockfish','bin',file))
  if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('Unexpected engine checksum for '+file)
  writeFileSync(join(__dirname,'knight','dist',file),bytes)
}
console.log('Verified and prepared Stockfish 19.')

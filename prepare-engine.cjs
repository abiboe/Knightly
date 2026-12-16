const {createHash}=require('node:crypto')
const {readFileSync,writeFileSync}=require('node:fs')
const {join}=require('node:path')

const assets={
  js:'2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c',
  wasm:'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de'
}
for(const [ext,hash] of Object.entries(assets)){
  const file='stockfish-19-lite-single.'+ext
  const bytes=readFileSync(join(__dirname,'node_modules','stockfish','bin',file))
  if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('Unexpected engine checksum for '+file)
  writeFileSync(join(__dirname,'knight','dist',file),bytes)
}
console.log('Verified and prepared Stockfish 19 Lite.')

'use strict'
const fs=require('node:fs')
const {origin}=require('../client/link.cjs')
const raw=process.argv[2]||process.env.HEXPILOT_URL
if(!raw)throw Error('Gib die öffentliche HTTPS-Basisadresse an.')
const url=origin(raw)
if(!url.startsWith('https://'))throw Error('Eine öffentliche Vorgabe muss HTTPS benutzen.')
fs.writeFileSync(require.resolve('../client/server.json'),JSON.stringify({url},null,2)+'\n')
console.log('Standardserver gesetzt:',url)

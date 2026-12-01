import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog,access} from '../src/catalog.mjs'
test('every register has unique fields and a stable path',()=>{
 assert.equal(new Set(catalog.map(x=>x.id)).size,catalog.length)
 for(const m of catalog)assert.equal(new Set(m.fields.map(f=>f.name)).size,m.fields.length)
})
test('families need verified links for student registers and cannot open staff or finance',()=>{
 const p={role:'Parent',students:[],classes:[]}
 for(const id of ['students','payroll','expenses'])assert.equal(access(p,catalog.find(m=>m.id===id)),'none')
 p.students=['S1'];assert.equal(access(p,catalog[0]),'student')
})

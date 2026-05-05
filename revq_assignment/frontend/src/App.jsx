import React, {useState} from 'react'
import ProductPage from './ProductPage'

export default function App(){
  const [id, setId] = useState('1')
  return (
    <div style={{padding:20,fontFamily:'Arial'}}>
      <h2>RevQ - Minimal Product Viewer</h2>
      <div style={{marginBottom:10}}>
        <label>Product id (canonical): </label>
        <input value={id} onChange={e=>setId(e.target.value)} style={{width:120}} />
        <small style={{marginLeft:10}}>Try ids like 1</small>
      </div>
      <ProductPage id={id} />
    </div>
  )
}

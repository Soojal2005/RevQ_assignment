import React, {useEffect, useState} from 'react'

function Row({label, children}){
  return <div style={{marginBottom:8}}><strong>{label}:</strong> {children}</div>
}

export default function ProductPage({id}){
  const [state, setState] = useState({loading:false,error:null,data:null});

  useEffect(()=>{
    if(!id) return;
    setState({loading:true,error:null,data:null});
    fetch(`http://localhost:4000/product/${id}`)
      .then(r=>{
        if(!r.ok) throw new Error('Fetch failed');
        return r.json()
      })
      .then(data=>setState({loading:false,error:null,data}))
      .catch(err=>setState({loading:false,error:err.message,data:null}));
  },[id]);

  if(state.loading) return <div>Loading...</div>
  if(state.error) return <div style={{color:'red'}}>Error: {state.error}</div>
  if(!state.data) return <div>Enter a product id and press Enter</div>

  const p = state.data.product
  return (
    <div>
      <h3>{p.canonical_name}</h3>
      <Row label="Brand">{p.brand}</Row>

      <h4>Price comparison</h4>
      <table style={{width:'100%',borderCollapse:'collapse'}}>
        <thead><tr><th style={{textAlign:'left'}}>Platform</th><th>Current</th><th>MRP</th><th>Discount</th><th>Last scraped</th></tr></thead>
        <tbody>
        {state.data.platforms.map((pl,idx)=> (
          <tr key={idx} style={{borderTop:'1px solid #ddd'}}>
            <td>{pl.platform}</td>
            <td>{pl.price && pl.price.selling_price != null ? pl.price.selling_price : '—'}</td>
            <td>{pl.price && pl.price.mrp != null ? pl.price.mrp : '—'}</td>
            <td>{pl.price && pl.price.discount_percent != null ? pl.price.discount_percent + '%' : '—'}</td>
            <td>{pl.price && pl.price.scraped_at ? pl.price.scraped_at : '—'}</td>
          </tr>
        ))}
        </tbody>
      </table>

      <h4>Availability</h4>
      {state.data.platforms.map((pl, i)=> (
        <div key={i} style={{marginBottom:8}}>
          <strong>{pl.platform}:</strong> Live in {pl.availability.live_in} of {pl.availability.total_pincodes} pincodes
          {pl.availability.out_of_stock_pincodes && pl.availability.out_of_stock_pincodes.length>0 ? (
            <div style={{fontSize:12,color:'#555'}}>Out of stock pincodes: {pl.availability.out_of_stock_pincodes.join(', ')}</div>
          ) : null}
        </div>
      ))}
    </div>
  )
}

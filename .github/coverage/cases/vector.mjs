export class Vector3 {
 set(x,y,z){Object.assign(this,{x,y,z});return this}
 applyMatrix4(matrix){return this.set(this.x+matrix.x,this.y+matrix.y,this.z+matrix.z)}
 toArray(out,i){out.set([this.x,this.y,this.z],i)}
}
export class BufferGeometry {attributes={};morphAttributes={};setIndex(index){this.index=index} setAttribute(k,v){this.attributes[k]=v} computeVertexNormals(){this.attributes.normal=new Float32BufferAttribute(this.attributes.position.array.map((v,i)=>i%3===2?1:0),3)} dispose(){this.disposals=(this.disposals??0)+1}}
export class Float32BufferAttribute {constructor(input,size){this.array=new Float32Array(input);this.count=this.array.length/size}}

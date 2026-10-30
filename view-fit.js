import {Vector3, MathUtils} from 'three';

// Fit the projected box, rather than a sphere that wastes space in top views.
export function boardFitDistance(bounds, direction, aspect, fov) {
  const forward=direction.clone().normalize();
  const right=new Vector3(0,1,0).cross(forward);
  if(right.lengthSq()<1e-8)right.set(1,0,0);
  right.normalize();
  const up=forward.clone().cross(right).normalize();
  const center=bounds.getCenter(new Vector3());
  const tanV=Math.tan(MathUtils.degToRad(fov)/2),tanH=tanV*aspect;
  let distance=0;
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
    const p=new Vector3(x,y,z).sub(center),depth=p.dot(forward);
    distance=Math.max(distance,depth+Math.abs(p.dot(right))/tanH,depth+Math.abs(p.dot(up))/tanV);
  }
  return distance*1.12;
}

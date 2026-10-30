import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3,PerspectiveCamera} from 'three';
import {boardFitDistance} from '../view-fit.js';

test('explorer camera fits all board corners at wide and narrow aspect ratios',()=>{
  const bounds=new Box3(new Vector3(-5,-.7,-3.1),new Vector3(5,.7,3.1));
  for(const aspect of [.6,1.5,3.4])for(const pose of [[8,10,12],[0,1,.0001],[0,-1,.0001],[0,.12,1]]){
    const direction=new Vector3(...pose).normalize();
    const camera=new PerspectiveCamera(35,aspect,.5,150);
    camera.position.copy(direction).multiplyScalar(boardFitDistance(bounds,direction,aspect,35));
    camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
    let extent=0;
    for(const x of [-5,5])for(const y of [-.7,.7])for(const z of [-3.1,3.1]){
      const p=new Vector3(x,y,z).project(camera);
      assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1,'corner stays inside the camera');
      extent=Math.max(extent,Math.abs(p.x),Math.abs(p.y));
    }
    assert.ok(extent>.75,'fit uses the available viewing area');
  }
});

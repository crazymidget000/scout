const database = new Promise((resolve,reject)=>{
  const request=indexedDB.open('scout-local',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('workspace');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(new Error('Browser storage is unavailable. Enable site storage to use your resume.'));
});
export async function getRecord(key){const db=await database;return new Promise((resolve,reject)=>{const tx=db.transaction('workspace');const req=tx.objectStore('workspace').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export async function setRecord(key,value){const db=await database;return new Promise((resolve,reject)=>{const tx=db.transaction('workspace','readwrite');tx.objectStore('workspace').put(value,key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});}
export async function clearWorkspace(){const db=await database;return new Promise((resolve,reject)=>{const tx=db.transaction('workspace','readwrite');tx.objectStore('workspace').clear();tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});}

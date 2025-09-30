import * as THREE from "three";
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from "three/examples/jsm/Addons.js";


// Create the scene
const scene  = new THREE.Scene();
scene.background = new THREE.Color("#F0F0F0");

// Create the camera
const camera = new THREE.PerspectiveCamera(75, window.innerWidth/window.innerHeight, 0.1, 1000);
camera.position.z = 7;

// Set up the renderer
const renderer = new THREE.WebGLRenderer({ antialias : true});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputEncoding = THREE.sRGBEncoding;
document.body.appendChild(renderer.domElement);
renderer.setPixelRatio(window.devicePixelRatio);


// Add OrbitControls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = true;
controls.enableZoom = true;
controls.dampingFactor = 0.05;

const pmrem = new THREE.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();

// Add mouse tracking
const mousePos = new THREE.Vector2(0,0);
window.addEventListener( "mousemove", (e) => {
  const x = e.clientX - innerWidth * 0.5;
  const y = e.clientY - innerHeight * 0.5;

  mousePos.x = x * 0.001;
  mousePos.y = y * 0.001;
});


// Animation loop
(async function init() {
  let envHdrTexture = await new HDRLoader().loadAsync("./../assets/cannon_1k_blurred.hdr");
  let envRT = pmrem.fromEquirectangular(envHdrTexture);

  const ring1 = CustomRings(envRT, 0.65, "white");
  ring1.scale.set(0.75, 0.75);
  scene.add(ring1);

  const ring2 = CustomRings(envRT, 0.35, new THREE.Color(0.25, 0.225, 0.215));
  ring2.scale.set(1.05, 1.05)
  scene.add(ring2);

  const ring3 = CustomRings(envRT, 0.15, new THREE.Color(0.7, 0.7, 0.7));
  ring3.scale.set(1.3, 1.3)
  scene.add(ring3);

  const hourLine = CustomLine(0.4, 0.135, 0.07, envRT, "white", 1);
  scene.add(hourLine);

  const minuteLine = CustomLine(0.8, 0.135, 0.07, envRT, new THREE.Color(0.5, 0.5, 0.5), 1);
  scene.add(minuteLine);

  const secondsLine = CustomLine(1, 0.075, 0.07, envRT, new THREE.Color(0.2, 0.2, 0.2), 1);
  scene.add(secondsLine);

  const cLines = clockLines(envRT);
  scene.add(cLines);

  renderer.setAnimationLoop(() => {
    // on utilise exponrntial averaging pour avoir une animation fluide 
    ring1.rotation.x = ring1.rotation.x * 0.95 + (mousePos.y * 1.3) * 0.05;
    ring1.rotation.y = ring1.rotation.y * 0.95 + (mousePos.x * 1.3) * 0.05;

    ring2.rotation.x = ring2.rotation.x * 0.95 + (mousePos.y * 0.375) * 0.05;
    ring2.rotation.y = ring2.rotation.y * 0.95 + (mousePos.x * 0.375) * 0.05;
  
    ring3.rotation.x = ring3.rotation.x * 0.95 + (-mousePos.y * 0.275) * 0.05;
    ring3.rotation.y = ring3.rotation.y * 0.95 + (-mousePos.x * 0.275) * 0.05;


    const date = new Date();
    const hourAngle = date.getHours() / 12 * Math.PI * 2;
    // hourLine.rotation.z = -hourAngle;
    // hourLine.position.set(Math.sin(hourAngle), Math.cos(hourAngle), 0);
    rotateLine(hourLine, hourAngle, ring1.rotation, 1.0, 0);

    const minuteAngle = date.getMinutes() / 60 * Math.PI * 2;
    // minuteLine.rotation.z = -minuteAngle;
    // minuteLine.position.set(Math.sin(minuteAngle), Math.cos(minuteAngle), 0);
    rotateLine(minuteLine, minuteAngle, ring1.rotation, 0.8, 0.1)

    const secondsAngle = date.getSeconds() / 60 * Math.PI * 2;
    // secondsLine.rotation.z = -secondsAngle;
    // secondsLine.position.set(Math.sin(secondsAngle), Math.cos(secondsAngle), 0);
    rotateLine(secondsLine, secondsAngle, ring1.rotation, 0.75, -0.1);

    cLines.children.forEach( (c, i) => {
      rotateLine(c, i / 12 * Math.PI * 2, ring1.rotation, 1.72, 0.2);
    });
    
    controls.update();
    renderer.render(scene, camera);
  });
})();

function rotateLine(line, angle, ringRotation, topTranslation, depthTranslation) {
  const tmatrix = new THREE.Matrix4().makeTranslation(0, topTranslation, depthTranslation);
  const rmatrix = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(0, 0, 1), -angle);
  const rlmatrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler().copy(ringRotation));

  line.matrix.copy(new THREE.Matrix4().multiply(rlmatrix).multiply(rmatrix).multiply(tmatrix));
  line.matrixAutoUpdate = false;
  line.matrixWorldNeedsUpdate = false;
};

//Creation d'un seul ring 
function CustomRings(envRT, thickness, color) {
  //Top ring of the clock 
  const ring = new THREE.Mesh( 
    new THREE.RingGeometry(2, 2 + thickness, 70),
    new THREE.MeshStandardMaterial({envMap: envRT.texture,
      roughness: 0,
      metalness: 1,
      side: THREE.DoubleSide,
      color, 
      envMapIntensity: 1})
    );
  ring.position.set(0, 0, 0.25*0.5);


  //outer cylinder of the ring
  const outerCylinder = new THREE.Mesh( 
    new THREE.CylinderGeometry(2 + thickness, 2 + thickness, 0.25, 70, 1, true),
    new THREE.MeshStandardMaterial({envMap: envRT.texture,
      roughness: 0,
      metalness: 1,
      side: THREE.DoubleSide,
      color, 
      envMapIntensity: 1})
    );
  outerCylinder.rotation.x = Math.PI * 0.5;

  // inner cylinder of the ring
  const innerCylinder = new THREE.Mesh( 
    new THREE.CylinderGeometry(2 , 2, 0.25, 140, 1, true),
    new THREE.MeshStandardMaterial({envMap: envRT.texture,
      roughness: 0,
      metalness: 1,
      side: THREE.DoubleSide,
      color, 
      envMapIntensity: 1})
    );
  innerCylinder.rotation.x = Math.PI * 0.5;

  //Bottom ring of the clock
  const ringOut = new THREE.Mesh( 
    new THREE.RingGeometry(2, 2 + thickness, 70),
    new THREE.MeshStandardMaterial({envMap: envRT.texture,
      roughness: 0,
      metalness: 1,
      side: THREE.DoubleSide,
      color, 
      envMapIntensity: 1})
    );
  ringOut.position.set(0, 0, -0.25*0.5);

  const group = new THREE.Group();
  group.add(ring, outerCylinder, innerCylinder, ringOut)

  return group;
};

// Creation d'une seule barre de l'horloge
function CustomLine(height, width, depth, envRT, color, envMapIntensity) {
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial( {envMap : envRT.texture, roughness: 0, metalness: 1, side: THREE.DoubleSide, color, envMapIntensity } )
  );
  box.position.set(0, 0, 0);

  const topCap = new THREE.Mesh(
    new THREE.CylinderGeometry(width * 0.5, width * 0.5, depth, 10),
    new THREE.MeshStandardMaterial({envMap : envRT.texture, roughness: 0, metalness: 1, side: THREE.DoubleSide, color, envMapIntensity } )
  );
  topCap.rotation.x = Math.PI * 0.5;
  topCap.position.set(0, +height * 0.5, 0);

  const bottomCap = new THREE.Mesh(
    new THREE.CylinderGeometry(width * 0.5, width * 0.5, depth, 10),
    new THREE.MeshStandardMaterial({envMap : envRT.texture, roughness: 0, metalness: 1, side: THREE.DoubleSide, color, envMapIntensity } )
  );
  bottomCap.rotation.x = Math.PI * 0.5;
  bottomCap.position.set(0, -height * 0.5, 0);

  const group = new THREE.Group();
  group.add(box, topCap, bottomCap);

  return group;
};

// Les lignes qui divisent l'horloge en 12 heures
function clockLines(envRT) {
  const group = new THREE.Group();

  for (let i = 0; i < 12; i++) {
    const line = CustomLine(0.1, 0.075, 0.025, envRT, new THREE.Color(0.65, 0.65, 0.65), 1);
    group.add(line);
  }

  return group;
};
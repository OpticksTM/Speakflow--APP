import {
    CanvasTexture,
    CatmullRomCurve3,
    Color,
    DirectionalLight,
    Float32BufferAttribute,
    Group,
    HemisphereLight,
    MathUtils,
    Mesh,
    MeshBasicMaterial,
    MeshPhysicalMaterial,
    MeshStandardMaterial,
    OrthographicCamera,
    RepeatWrapping,
    Scene,
    SRGBColorSpace,
    SphereGeometry,
    TubeGeometry,
    Vector3,
    WebGLRenderer
} from 'three';

const POSES = {
    idle: { rise: 0, yaw: -0.2, tilt: -0.06, ears: 0 },
    listening: { rise: 0.1, yaw: -0.31, tilt: 0.1, ears: 0.18 },
    practicing: { rise: 0.1, yaw: -0.31, tilt: 0.1, ears: 0.18 },
    processing: { rise: -0.04, yaw: -0.44, tilt: -0.17, ears: -0.1 },
    speaking: { rise: 0.05, yaw: -0.12, tilt: 0.02, ears: 0.04 }
};

function makeSoftPile() {
    const canvas = document.createElement('canvas');
    const size = 256;
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    const pixels = context.createImageData(size, size);
    const columns = 112;
    const rows = 58;
    let seed = 573;
    const heights = Float32Array.from({ length: columns * rows }, () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    });
    const heightAt = (x, y) => heights[(y % rows) * columns + (x % columns)];

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const gx = x * columns / size;
            const gy = y * rows / size;
            const left = Math.floor(gx);
            const top = Math.floor(gy);
            const u = MathUtils.smoothstep(gx - left, 0, 1);
            const v = MathUtils.smoothstep(gy - top, 0, 1);
            const upper = MathUtils.lerp(heightAt(left, top), heightAt(left + 1, top), u);
            const lower = MathUtils.lerp(heightAt(left, top + 1), heightAt(left + 1, top + 1), u);
            const height = Math.round(234 + 21 * MathUtils.lerp(upper, lower, v));
            const offset = 4 * (y * size + x);
            pixels.data[offset] = pixels.data[offset + 1] = pixels.data[offset + 2] = height;
            pixels.data[offset + 3] = 255;
        }
    }

    context.putImageData(pixels, 0, 0);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(2, 1);
    return texture;
}

function makeHead() {
    const geometry = new SphereGeometry(1, 48, 32);
    const position = geometry.getAttribute('position');
    const colors = [];
    const ivory = new Color('#fff3e5');
    const cream = new Color('#ebcfb0');
    const muzzle = new Color('#fff9ef');
    const stripe = new Color('#b7805c');
    const tint = new Color();
    const bell = distance => Math.exp(-distance * distance);

    for (let index = 0; index < position.count; index++) {
        const x = position.getX(index);
        const y = position.getY(index);
        const z = position.getZ(index);
        const front = MathUtils.smoothstep(z, 0.18, 0.9);
        const lower = 1 - MathUtils.smoothstep(y, -0.42, 0.28);
        const forehead = MathUtils.smoothstep(y, 0.19, 0.71);
        const marking = bell(x / (0.11 + 0.06 * forehead)) * forehead * MathUtils.smoothstep(z, -0.12, 0.36);
        const eyeMark = bell((Math.abs(x) - 0.42) / 0.28) * bell((y - 0.19) / 0.34) * front;
        tint.copy(cream).lerp(ivory, front * 0.95).lerp(cream, eyeMark * 0.62);
        tint.lerp(muzzle, front * lower * 0.82).lerp(stripe, marking * 0.74);
        colors.push(tint.r, tint.g, tint.b);

        const side = MathUtils.smoothstep(Math.abs(x), 0.73, 0.98);
        const cheek = bell((y + 0.26) / 0.24) * MathUtils.smoothstep(z, -0.3, 0.5);
        const tuft = bell((y + 0.15) / 0.08) + 0.7 * bell((y + 0.36) / 0.09);
        position.setX(index, x * (1 + side * (0.073 * cheek + 0.023 * tuft)));
    }

    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return geometry;
}

function createPet() {
    const pet = new Group();
    const face = new Group();
    pet.add(face);

    const sphere = new SphereGeometry(1, 28, 20);
    const headGeometry = makeHead();
    const pile = makeSoftPile();
    const velvet = {
        roughness: 1, specularIntensity: 0.15, sheen: 0.82, sheenRoughness: 0.74,
        sheenColor: new Color('#f6e4ce'), map: pile, bumpMap: pile, bumpScale: 0.038
    };
    const fur = new MeshPhysicalMaterial({ ...velvet, color: '#fff3df' });
    const cream = new MeshPhysicalMaterial({ ...velvet, color: '#e9c7a5' });
    const headMaterial = new MeshPhysicalMaterial({ ...velvet, vertexColors: true });
    const blush = new MeshStandardMaterial({ color: '#f0c4ad', roughness: 0.9 });
    const rose = new MeshPhysicalMaterial({ ...velvet, color: '#e6aa95', bumpScale: 0.02 });
    const nose = new MeshStandardMaterial({ color: '#be887b', roughness: 0.78 });
    const dark = new MeshStandardMaterial({ color: '#232c38', roughness: 0.5 });
    const white = new MeshBasicMaterial({ color: '#fffaf0' });

    function oval(parent, material, position, size, geometry = sphere) {
        const mesh = new Mesh(geometry, material);
        mesh.position.set(...position);
        mesh.scale.set(...size);
        parent.add(mesh);
        return mesh;
    }

    const tailTip = new Vector3(0.98, -0.29, -0.26);
    const tailCurve = new CatmullRomCurve3([
        new Vector3(0.25, -0.58, -0.16), new Vector3(0.65, -0.64, -0.27),
        new Vector3(0.95, -0.54, -0.28), tailTip
    ]);
    const tailGeometry = new TubeGeometry(tailCurve, 20, 0.125, 12, false);
    pet.add(new Mesh(tailGeometry, cream));
    oval(pet, cream, tailTip.toArray(), [0.125, 0.13, 0.125]);

    oval(pet, cream, [0, -0.32, -0.12], [0.45, 0.39, 0.35]);
    oval(pet, fur, [0, -0.37, 0.16], [0.315, 0.28, 0.13]);
    oval(face, headMaterial, [0, 0.49, 0], [0.79, 0.66, 0.58], headGeometry);

    const ears = [];
    const eyes = [];
    for (const side of [-1, 1]) {
        const ear = new Group();
        ear.position.set(0.58 * side, 1.07, -0.095);
        oval(ear, cream, [0, 0, 0], [0.286, 0.342, 0.196]);
        oval(ear, rose, [0, 0.027, 0.143], [0.199, 0.238, 0.081]);
        face.add(ear);
        ears.push(ear);

        const cheek = oval(face, blush, [0.423 * side, 0.38, 0.47], [0.113, 0.058, 0.023]);
        cheek.rotation.y = 0.31 * side;

        const eye = new Group();
        eye.position.set(0.271 * side, 0.58, 0.541);
        oval(eye, dark, [0, 0, 0], [0.143, 0.171, 0.105]);
        oval(eye, white, [-0.037, 0.052, 0.093], [0.04, 0.04, 0.02]);
        oval(eye, white, [0.049, -0.041, 0.094], [0.017, 0.017, 0.012]);
        face.add(eye);
        eyes.push(eye);

        oval(pet, fur, [0.38 * side, -0.33, 0.26], [0.155, 0.14, 0.149]);
        oval(pet, fur, [0.235 * side, -0.68, 0.18], [0.17, 0.107, 0.161]);
    }

    oval(face, nose, [0, 0.379, 0.577], [0.062, 0.042, 0.046]);
    const smileCurve = new CatmullRomCurve3([
        new Vector3(-0.111, 0.295, 0.558), new Vector3(-0.06, 0.251, 0.566),
        new Vector3(0, 0.235, 0.57), new Vector3(0.06, 0.251, 0.566),
        new Vector3(0.111, 0.295, 0.558)
    ]);
    const smileGeometry = new TubeGeometry(smileCurve, 14, 0.02, 7, false);
    const smile = new Mesh(smileGeometry, dark);
    face.add(smile);

    const mouth = oval(face, dark, [0, 0.256, 0.571], [0.083, 0.039, 0.029]);
    mouth.visible = false;

    return {
        pet, face, ears, eyes, smile, mouth,
        dispose() {
            pile.dispose();
            headGeometry.dispose();
            sphere.dispose();
            smileGeometry.dispose();
            tailGeometry.dispose();
            for (const material of [fur, cream, headMaterial, blush, rose, nose, dark, white]) material.dispose();
        }
    };
}

export function createMascotScene(host, startingPhase, onContextLost) {
    const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    const canvas = renderer.domElement;
    const scene = new Scene();
    const camera = new OrthographicCamera(-1.325, 1.325, 1.66, -0.99, 0.1, 20);
    camera.position.z = 6;

    const light = new DirectionalLight('#fffbf5', 1.65);
    light.position.set(-2.5, 3.1, 4);
    scene.add(light, new HemisphereLight('#fff9f1', '#dfcdbb', 1.6));
    const { pet, face, ears, eyes, smile, mouth, dispose: disposePet } = createPet();
    scene.add(pet);

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let phase = startingPhase;
    let requestedFrame = 0;
    let lastRender = 0;
    let time = 0;
    let unavailable = false;

    function paint(delta, still) {
        const pose = POSES[phase] || POSES.idle;
        const ease = still ? 1 : 1 - Math.exp(-9 * delta);
        const breathe = still ? 0 : Math.sin(time * 2.5) * 0.026;
        const blinkCycle = time % 4.7;
        const blink = still || blinkCycle > 0.15 ? 0 : Math.sin(blinkCycle / 0.15 * Math.PI);

        face.position.y = MathUtils.lerp(face.position.y, pose.rise + breathe, ease);
        face.rotation.y = MathUtils.lerp(face.rotation.y, pose.yaw, ease);
        face.rotation.z = MathUtils.lerp(face.rotation.z, pose.tilt, ease);
        ears.forEach((ear, index) => {
            const side = index === 0 ? -1 : 1;
            ear.rotation.z = side * (-0.14 + pose.ears);
        });
        for (const eye of eyes) eye.scale.y = 1 - blink * 0.88;

        mouth.visible = phase === 'speaking';
        smile.visible = !mouth.visible;
        mouth.scale.y = still ? 0.056 : 0.035 + Math.abs(Math.sin(time * 15)) * 0.045;

        renderer.render(scene, camera);
    }

    function frame(timestamp) {
        requestedFrame = requestAnimationFrame(frame);
        if (timestamp - lastRender < 1000 / 30) return;
        const delta = Math.min((timestamp - lastRender) / 1000, 0.08);
        lastRender = timestamp;
        time += delta;
        paint(delta, false);
    }

    function syncPlayback() {
        cancelAnimationFrame(requestedFrame);
        requestedFrame = 0;
        if (unavailable || document.hidden) return;
        if (motionPreference.matches) {
            paint(0, true);
        } else {
            lastRender = performance.now();
            requestedFrame = requestAnimationFrame(frame);
        }
    }

    function resize() {
        if (unavailable) return;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(host.clientWidth || 96, host.clientHeight || 96, false);
        paint(0, true);
    }

    function onLoss() {
        unavailable = true;
        syncPlayback();
        onContextLost();
    }

    host.append(canvas);
    const sizes = new ResizeObserver(resize);
    sizes.observe(host);
    canvas.addEventListener('webglcontextlost', onLoss);
    document.addEventListener('visibilitychange', syncPlayback);
    motionPreference.addEventListener('change', syncPlayback);
    resize();
    syncPlayback();

    return {
        setPhase(next) {
            phase = next;
            if (motionPreference.matches && !unavailable && !document.hidden) paint(0, true);
        },
        dispose() {
            unavailable = true;
            syncPlayback();
            sizes.disconnect();
            canvas.removeEventListener('webglcontextlost', onLoss);
            document.removeEventListener('visibilitychange', syncPlayback);
            motionPreference.removeEventListener('change', syncPlayback);
            disposePet();
            renderer.dispose();
            if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
            canvas.remove();
        }
    };
}

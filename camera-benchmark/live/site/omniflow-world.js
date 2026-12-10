import { AnimationClip as e, Bone as t, Box3 as n, BoxGeometry as r, BufferAttribute as i, BufferGeometry as a, CanvasTexture as o, CircleGeometry as s, ClampToEdgeWrapping as c, Color as l, ColorManagement as u, Controls as d, CylinderGeometry as f, DirectionalLight as p, DoubleSide as m, DynamicDrawUsage as h, Euler as g, ExtrudeGeometry as _, FileLoader as v, FrontSide as y, GLSL3 as b, Group as x, HalfFloatType as S, HemisphereLight as C, ImageBitmapLoader as w, InstancedBufferAttribute as T, InstancedBufferGeometry as E, InstancedMesh as D, InterleavedBuffer as O, InterleavedBufferAttribute as k, Interpolant as A, InterpolateDiscrete as ee, InterpolateLinear as j, Line as te, LineBasicMaterial as ne, LineLoop as re, LineSegments as ie, LinearFilter as M, LinearMipmapLinearFilter as ae, LinearMipmapNearestFilter as oe, LinearSRGBColorSpace as se, Loader as ce, LoaderUtils as le, MOUSE as ue, Material as de, MathUtils as fe, Matrix3 as pe, Matrix4 as me, Mesh as N, MeshBasicMaterial as he, MeshDepthMaterial as ge, MeshPhysicalMaterial as _e, MeshStandardMaterial as P, MirroredRepeatWrapping as ve, NearestFilter as ye, NearestMipmapLinearFilter as be, NearestMipmapNearestFilter as xe, NeutralToneMapping as Se, NoColorSpace as Ce, NumberKeyframeTrack as we, Object3D as Te, OrthographicCamera as Ee, PCFShadowMap as De, PerspectiveCamera as Oe, Plane as ke, PlaneGeometry as Ae, PointLight as je, Points as Me, PointsMaterial as Ne, PropertyBinding as Pe, Quaternion as Fe, QuaternionKeyframeTrack as Ie, RGBAFormat as Le, RawShaderMaterial as Re, Ray as ze, Raycaster as Be, RepeatWrapping as Ve, SRGBColorSpace as He, Scene as Ue, ShaderChunk as We, ShaderMaterial as Ge, Shape as Ke, Skeleton as qe, SkinnedMesh as Je, Sphere as Ye, SphereGeometry as Xe, Spherical as Ze, SpotLight as Qe, TOUCH as $e, Texture as et, TextureLoader as tt, TorusGeometry as nt, TriangleFanDrawMode as rt, TriangleStripDrawMode as it, TrianglesDrawMode as at, Vector2 as ot, Vector3 as F, Vector4 as st, VectorKeyframeTrack as ct, WebGLRenderTarget as lt, WebGLRenderer as ut } from "./vendor/three.module.js";
// src/sim/layout.ts
var I = {
	x0: -15,
	z0: -10,
	x1: 15,
	z1: 10
}, dt = {
	x0: -13,
	x1: -9,
	z: 10,
	centre: [-11, 10]
}, ft = {
	x0: 9,
	x1: 13,
	z: 10,
	centre: [11, 10]
}, L = {
	x0: -14.5,
	z0: 5.5,
	x1: 14.5,
	z1: 8.5
};
L.z0 + .4;
var pt = {
	A: {
		id: "A",
		name: "Main sale",
		rect: {
			x0: -14,
			z0: -3,
			x1: -1.5,
			z1: 4.5
		},
		capacity: 24,
		anchor: [-7.75, .75]
	},
	B: {
		id: "B",
		name: "Same sale stock",
		rect: {
			x0: .5,
			z0: -9.3,
			x1: 9,
			z1: -3
		},
		capacity: 20,
		anchor: [4.75, -6.1]
	},
	C: {
		id: "C",
		name: "Fitting",
		rect: {
			x0: -14,
			z0: -9.5,
			x1: -2,
			z1: -4
		},
		capacity: 8,
		anchor: [-8, -5.4]
	},
	D: {
		id: "D",
		name: "Checkout",
		rect: {
			x0: 5,
			z0: -2,
			x1: 14.3,
			z1: 5.2
		},
		capacity: 12,
		anchor: [9.6, 1.6]
	}
}, mt = [
	"A",
	"B",
	"C",
	"D"
], ht = [
	{
		id: "A1",
		zone: "A",
		x: -11.6,
		z: -1.6,
		w: 2.6,
		d: .7,
		kind: "rail"
	},
	{
		id: "A2",
		zone: "A",
		x: -7.8,
		z: -1.6,
		w: 2.6,
		d: .7,
		kind: "rail"
	},
	{
		id: "A3",
		zone: "A",
		x: -4,
		z: -1.6,
		w: 2.6,
		d: .7,
		kind: "rail"
	},
	{
		id: "A4",
		zone: "A",
		x: -11.6,
		z: .9,
		w: 2.6,
		d: .7,
		kind: "rail"
	},
	{
		id: "A5",
		zone: "A",
		x: -7.8,
		z: .9,
		w: 2.6,
		d: .7,
		kind: "rail"
	},
	{
		id: "A6",
		zone: "A",
		x: -4,
		z: .9,
		w: 2.6,
		d: .7,
		kind: "rail"
	},
	{
		id: "A7",
		zone: "A",
		x: -10.2,
		z: 3.3,
		w: 2.2,
		d: 1.2,
		kind: "table"
	},
	{
		id: "A8",
		zone: "A",
		x: -5.4,
		z: 3.3,
		w: 2.2,
		d: 1.2,
		kind: "table"
	},
	{
		id: "B1",
		zone: "B",
		x: 2.4,
		z: -8,
		w: 2.4,
		d: .7,
		kind: "rail"
	},
	{
		id: "B2",
		zone: "B",
		x: 6,
		z: -8,
		w: 2.4,
		d: .7,
		kind: "rail"
	},
	{
		id: "B3",
		zone: "B",
		x: 2.4,
		z: -5.6,
		w: 2.4,
		d: .7,
		kind: "rail"
	},
	{
		id: "B4",
		zone: "B",
		x: 6,
		z: -5.6,
		w: 2.4,
		d: .7,
		kind: "rail"
	},
	{
		id: "B5",
		zone: "B",
		x: 4.2,
		z: -3.9,
		w: 2.2,
		d: 1.1,
		kind: "table"
	}
], gt = {
	w: 1.35,
	d: 1.9,
	z0: -9.8,
	firstX: -13.6
};
function _t(e) {
	return [gt.firstX + gt.w * (e + .5), gt.z0 + gt.d / 2];
}
var vt = [
	[-12.6, -6.6],
	[-3.2, -6.6],
	[-3.2, -5],
	[-12.6, -5]
], yt = [-2.4, -6.2], bt = [
	{
		id: 1,
		x: 12.6,
		z: -.8,
		cashier: [13.5, -.8],
		serve: [11.6, -.8]
	},
	{
		id: 2,
		x: 12.6,
		z: 1.4,
		cashier: [13.5, 1.4],
		serve: [11.6, 1.4]
	},
	{
		id: 3,
		x: 12.6,
		z: 3.6,
		cashier: [13.5, 3.6],
		serve: [11.6, 3.6]
	}
], xt = {
	w: 1.2,
	d: 1.6,
	h: 1
}, St = .75, Ct = [[10.4, .2], [10.4, 9.4]], wt = [
	[10.4, .2],
	[10.4, 4.7],
	[9, 4.7],
	[9, -1.4],
	[7.6, -1.4],
	[7.6, 4.7],
	[6.2, 4.7],
	[6.2, -1.4]
], Tt = [10.4, -1.6], Et = [-1.2, 2.6], Dt = [-8.4, 9.2], Ot = [-11, 9.6], kt = {
	entrance: [-11, 9.4],
	walkW: [-11, 7],
	walkMidW: [-5, 7],
	walkMid: [0, 7],
	walkMidE: [5.5, 7],
	walkE: [11, 7],
	exit: [11, 9.4],
	aSouth: [-7.8, 5],
	aCentre: [-7.8, -.35],
	aNorth: [-7.8, -3.4],
	aisleS: [-.6, 5],
	aisleMid: [-.6, -.4],
	aisleN: [-.6, -3.5],
	cLaneE: [-2.6, -4.4],
	cLaneW: [-12.6, -4.4],
	bSouth: [4.6, -2.6],
	bCentre: [4.6, -6.8],
	dWest: [4.4, 1.6],
	dQueueTail: [10.4, 5],
	dExitLane: [12, 5.6]
}, At = [
	["entrance", "walkW"],
	["walkW", "walkMidW"],
	["walkMidW", "walkMid"],
	["walkMid", "walkMidE"],
	["walkMidE", "walkE"],
	["walkE", "exit"],
	["walkMidW", "aSouth"],
	["aSouth", "aCentre"],
	["aCentre", "aNorth"],
	["aNorth", "cLaneW"],
	["walkMid", "aisleS"],
	["aisleS", "aisleMid"],
	["aisleMid", "aisleN"],
	["aisleN", "cLaneE"],
	["aCentre", "aisleMid"],
	["aNorth", "aisleN"],
	["cLaneE", "cLaneW"],
	["aisleN", "bSouth"],
	["bSouth", "bCentre"],
	["aisleMid", "dWest"],
	["bSouth", "dWest"],
	["dWest", "dQueueTail"],
	["walkMidE", "dQueueTail"],
	["dQueueTail", "walkE"],
	["walkMidE", "dWest"],
	["dExitLane", "walkE"],
	["dExitLane", "exit"]
], R = {
	height: 1.3,
	frontHeight: .5,
	thickness: .18,
	cap: .006,
	capWidth: .03
}, z = {
	lip: .4,
	thickness: .5,
	cornerRadius: .7,
	top: -.004
}, jt = z.top - z.thickness, Mt = {
	x0: I.x0 - R.thickness - z.lip,
	x1: I.x1 + R.thickness + z.lip,
	z0: I.z0 - R.thickness - z.lip,
	z1: I.z1 + R.thickness + z.lip
}, Nt = {
	height: 2,
	panel: .06,
	jamb: .15,
	headerHeight: .12,
	doorZ: gt.z0 + gt.d,
	doorWidth: gt.w - .3,
	doorHeight: 1.88,
	lampY: 1.94
}, Pt = {
	bodyHeight: xt.h - .05,
	topY: xt.h,
	poleDx: -xt.w / 2 + .09,
	poleDz: -xt.d / 2 + .09,
	poleTopY: 2.12,
	lampRadius: .1
};
function Ft(e) {
	let t = bt[e];
	return [
		t.x + Pt.poleDx,
		Pt.poleTopY,
		t.z + Pt.poleDz
	];
}
var It = {
	baseRadius: .24,
	postRadius: .024,
	postTop: 1.42
}, Lt = 2.3, B = {
	postHeight: 3.95,
	x0: -4.4,
	x1: 4.4,
	zNorth: 5.28,
	zSouth: 8.72,
	rows: [6.25, 7.75],
	sag: .3,
	scales: [.78, .64]
}, Rt = (Mt.x1 - Mt.x0) / 2 + 1.3, V = {
	paper: "#F4F5F7",
	model: "#FBFBFC",
	floor: "#E9EBEE",
	floorLetter: "#D3D7DD",
	ink: "#14171C",
	inkSoft: "#5B6472",
	inkFaint: "#9AA2AE",
	line: "#DDE1E6",
	card: "#FFFFFF",
	system: "#2F5BEA",
	systemSoft: "#E8EDFD",
	clear: "#1E9E6A",
	building: "#F2A900",
	spilling: "#F26A1B",
	blocked: "#E5352B",
	uncertain: "#8A93A0",
	gold: "#D9A441",
	maroon: "#6B1329",
	raya: "#1F6F5C",
	garmentStone: "#C9CED6"
}, zt = {
	clear: V.clear,
	building: V.building,
	spilling: V.spilling,
	blocked: V.blocked
}, Bt = { family: "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, sans-serif" }, Vt = {
	out: "cubic-bezier(0.22, 1, 0.36, 1)",
	inOut: "cubic-bezier(0.65, 0, 0.35, 1)"
}, Ht = new F(-.32, .9, .33).normalize(), Ut = 2.85, Wt = new l("#ffffff").lerp(new l(V.gold), .12), Gt = new F(.7, .3, .64).normalize(), Kt = .8, qt = new l("#ffffff").lerp(new l(V.system), .1), Jt = 1.75, Yt = new l("#ffffff").lerp(new l(V.system), .045), Xt = new l(V.paper).lerp(new l(V.gold), .1).multiplyScalar(1.5);
function Zt(e) {
	return .2126 * e.r + .7152 * e.g + .0722 * e.b;
}
var Qt = new l("#ffffff").lerp(new l(V.gold), .4).multiplyScalar(.19), $t = (Ut * Ht.y * Zt(Wt) + Kt * Gt.y * Zt(qt) + Jt * Zt(Yt)) / Math.PI, en = (() => {
	let e = Jt * (Zt(Yt) + Zt(Xt)) / 2, t = Ut * Ht.z * Zt(Wt) + Kt * Gt.z * Zt(qt) + e, n = Kt * Gt.x * Zt(qt) + e;
	return (t * .6 + n * .4) / Math.PI;
})();
function tn(e) {
	let t = .76, n = .24, r = e.r, i = e.g, a = e.b, o = Math.max(r, i, a);
	if (o >= t) {
		let e = n * n / (1 - Math.min(o, .985)) + t - n, s = 1 - 1 / (.15 * (e - o) + 1), c = e / o;
		r = (r - o * s) / (1 - s) * c, i = (i - o * s) / (1 - s) * c, a = (a - o * s) / (1 - s) * c;
	}
	let s = Math.min(r, i, a), c = (s < .04 ? Math.sqrt(Math.max(0, s) / 6.25) : s + .04) - s;
	return new l(r + c, i + c, a + c);
}
var nn = .94;
function H(e, t = en) {
	let n = tn(new l(e)).multiplyScalar(1 / t), r = Math.max(n.r, n.g, n.b);
	return r > nn && n.multiplyScalar(nn / r), n;
}
function U(e) {
	return tn(new l(e));
}
var rn = .5, an = .3, on = .7, sn = .3, cn = .75;
function ln(e) {
	e.fragmentShader = e.fragmentShader.replace("#include <aomap_fragment>", `#ifdef USE_AOMAP
  float faceUp = saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
  float skyLost = ( 1.0 - texture2D( aoMap, vAoMapUv ).r ) * aoMapIntensity;
  float uprightShare = mix( ${an.toFixed(3)}, ${on.toFixed(3)}, smoothstep( ${sn.toFixed(3)}, ${cn.toFixed(3)}, skyLost ) );
  float ambientOcclusion = 1.0 - skyLost * mix( uprightShare, 1.0, faceUp );
  vec3 shade = pow( vec3( ambientOcclusion ), vec3( ${.9.toFixed(3)}, 1.0, ${1.14.toFixed(3)} ) );
  reflectedLight.indirectDiffuse *= shade;
  reflectedLight.directDiffuse *= mix( vec3( 1.0 ), shade, ${rn.toFixed(3)} );
#endif`);
}
function W(e, t, n) {
	return `#${new l(e).lerp(new l(t), n).getHexString()}`;
}
// src/scene/figures/contactShadow.ts
var un = 1.5, dn = .004, fn = U(W(V.ink, V.system, .12)), pn = `
  attribute vec4 aBase;
  attribute vec4 aStep;
  varying vec2 vLocal;
  varying vec4 vStep;
  void main() {
    float s = sin(aBase.z);
    float c = cos(aBase.z);
    vec2 local = position.xz * ${un.toFixed(2)};
    vec2 scaled = local * aBase.w;
    // Same turn as rotation.y = heading on the figure above.
    vec2 world = vec2(scaled.x * c + scaled.y * s, -scaled.x * s + scaled.y * c) + aBase.xy;
    vLocal = local;
    vStep = aStep;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world.x, ${dn.toFixed(4)}, world.y, 1.0);
  }
`, mn = "\n  uniform vec3 uTint;\n  varying vec2 vLocal;\n  varying vec4 vStep;\n\n  // The same foot path as the figure shader (figGait in figureShader.ts).\n  vec2 gait(float u) {\n    u = fract(u);\n    if (u < 0.5) return vec2(1.0 - 4.0 * u, 0.0);\n    float t = 2.0 * u - 1.0;\n    return vec2(((-8.0 * t + 12.0) * t - 2.0) * t - 1.0, sin(3.14159265359 * t));\n  }\n  float pool(vec2 p, vec2 centre, vec2 radius) {\n    vec2 d = (p - centre) / radius;\n    return exp(-dot(d, d) * 1.5);\n  }\n  void main() {\n    float halfStep = vStep.z * vStep.y;\n    vec2 left = gait(vStep.x);\n    vec2 right = gait(vStep.x + 0.5);\n    float body = pool(vLocal, vec2(0.0, 0.02), vec2(0.34, 0.27));\n    float printL = pool(vLocal, vec2(0.082, 0.032 + halfStep * left.x), vec2(0.070, 0.150)) * (1.0 - 0.9 * left.y);\n    float printR = pool(vLocal, vec2(-0.082, 0.032 + halfStep * right.x), vec2(0.070, 0.150)) * (1.0 - 0.9 * right.y);\n    float alpha = (0.30 * body + 0.46 * max(printL, printR) + 0.12 * min(printL, printR)) * vStep.w;\n    if (alpha < 0.004) discard;\n    gl_FragColor = vec4(uTint, min(alpha, 0.72));\n    #include <tonemapping_fragment>\n    #include <colorspace_fragment>\n  }\n", hn = class {
	mesh;
	base;
	step;
	capacity;
	count = 0;
	constructor(e, t) {
		this.capacity = e;
		let n = new Ae(1, 1).rotateX(-Math.PI / 2), r = new E();
		r.setIndex(n.getIndex()), r.setAttribute("position", n.getAttribute("position")), this.base = new T(new Float32Array(e * 4), 4), this.step = new T(new Float32Array(e * 4), 4), this.base.setUsage(h), this.step.setUsage(h), r.setAttribute("aBase", this.base), r.setAttribute("aStep", this.step), r.instanceCount = 0;
		let i = new Ge({
			vertexShader: pn,
			fragmentShader: mn,
			uniforms: { uTint: { value: fn } },
			transparent: !0,
			depthWrite: !1,
			polygonOffset: !0,
			polygonOffsetFactor: -1,
			polygonOffsetUnits: -1
		});
		this.mesh = new N(r, i), this.mesh.frustumCulled = !1, this.mesh.renderOrder = t;
	}
	begin() {
		this.count = 0;
	}
	add(e, t, n, r, i, a, o, s) {
		if (this.count >= this.capacity) return;
		let c = this.count++ * 4, l = this.base.array, u = this.step.array;
		l[c] = e, l[c + 1] = t, l[c + 2] = n, l[c + 3] = r, u[c] = i, u[c + 1] = a, u[c + 2] = o, u[c + 3] = s;
	}
	end() {
		let e = this.count * 4;
		for (let t of [this.base, this.step]) t.clearUpdateRanges(), t.addUpdateRange(0, e), t.needsUpdate = !0;
		this.mesh.geometry.instanceCount = this.count;
	}
	dispose() {
		this.mesh.geometry.dispose(), this.mesh.material.dispose();
	}
}, G = {
	ink: 0,
	inkMid: 1,
	inkSoft: 2,
	slate: 3,
	stone: 4,
	stoneLight: 5,
	maroon: 6,
	gold: 7,
	skin: 8,
	hairDark: 9,
	hairSoft: 10,
	shoes: 11,
	bag: 12,
	accent: 13,
	system: 14,
	systemDeep: 15,
	ghost: 16,
	skinFirst: 17,
	cream: 22,
	taupe: 23,
	hairBrown: 24,
	hairGrey: 25
}, gn = [
	"#EBCDB4",
	"#DDB796",
	"#C99C78",
	"#AC7C59",
	"#845A40"
], _n = [
	3,
	5,
	4,
	3,
	1
], vn = [
	H(W(V.ink, V.inkSoft, .1)),
	H(W(V.ink, V.inkSoft, .5)),
	H(V.inkSoft),
	H(W(V.inkSoft, V.garmentStone, .3)),
	H(W(V.garmentStone, V.inkSoft, .38)),
	H(W(V.garmentStone, V.inkSoft, .22)),
	H(W(W(V.maroon, V.ink, .4), V.inkSoft, .3)),
	H(W(W(V.gold, V.ink, .42), V.inkSoft, .34)),
	H(gn[1]),
	H(W(V.ink, V.inkSoft, .05)),
	H(W(V.ink, V.inkSoft, .42)),
	H(W(V.ink, V.inkSoft, .06)),
	H(W(W(V.garmentStone, V.gold, .18), V.model, .2)),
	H(V.model),
	H(V.system),
	H(W(V.system, V.ink, .55)),
	H(W(V.uncertain, V.inkSoft, .3)),
	...gn.map((e) => H(e)),
	H(W(W(V.garmentStone, V.gold, .3), V.inkSoft, .2)),
	H(W(W(V.gold, V.maroon, .4), V.inkSoft, .5)),
	H(W(W(V.gold, V.maroon, .55), V.ink, .74)),
	H(W(V.inkSoft, V.garmentStone, .5))
], yn = .3, bn = .62, xn = .1;
function Sn(e) {
	let t = Math.min(.9999, Math.max(0, e)) * 16;
	for (let e = 0; e < 5; e++) if (t -= _n[e], t < 0) return G.skinFirst + e;
	return G.skinFirst;
}
var Cn = H(W(V.blocked, V.ink, .38)), wn = .44, Tn = .86, En = .15, Dn = [
	{
		top: G.stone,
		bottom: G.ink
	},
	{
		top: G.ink,
		bottom: G.inkSoft
	},
	{
		top: G.slate,
		bottom: G.ink
	},
	{
		top: G.stoneLight,
		bottom: G.inkMid
	},
	{
		top: G.inkMid,
		bottom: G.slate
	},
	{
		top: G.maroon,
		bottom: G.ink
	},
	{
		top: G.inkSoft,
		bottom: G.ink
	},
	{
		top: G.cream,
		bottom: G.inkMid
	},
	{
		top: G.ink,
		bottom: G.stone
	},
	{
		top: G.slate,
		bottom: G.inkMid
	},
	{
		top: G.gold,
		bottom: G.ink
	},
	{
		top: G.stoneLight,
		bottom: G.ink
	},
	{
		top: G.taupe,
		bottom: G.ink
	},
	{
		top: G.inkMid,
		bottom: G.cream
	},
	{
		top: G.cream,
		bottom: G.taupe
	},
	{
		top: G.stone,
		bottom: G.inkSoft
	},
	{
		top: G.taupe,
		bottom: G.stoneLight
	},
	{
		top: G.ink,
		bottom: G.taupe
	}
], On = [
	G.hairDark,
	G.hairBrown,
	G.hairSoft,
	G.hairGrey
], kn = [
	8,
	4,
	3,
	1
];
function An(e) {
	let t = Math.min(.9999, Math.max(0, e)) * 16;
	for (let e = 0; e < On.length; e++) if (t -= kn[e], t < 0) return On[e];
	return G.hairDark;
}
var jn = [
	G.inkSoft,
	G.stoneLight,
	G.inkMid,
	G.cream,
	G.slate,
	G.maroon,
	G.ink
], Mn = {
	[G.ink]: 0,
	[G.inkMid]: 1,
	[G.inkSoft]: 2,
	[G.maroon]: 2,
	[G.gold]: 3,
	[G.slate]: 3,
	[G.stone]: 4,
	[G.stoneLight]: 5,
	[G.taupe]: 2,
	[G.cream]: 5
};
function Nn(e, t) {
	for (let n = 0; n < jn.length; n++) {
		let r = jn[(e + n) % jn.length];
		if (Math.abs(Mn[r] - Mn[t]) >= 2) return r;
	}
	return jn[e % jn.length];
}
var Pn = {
	top: G.system,
	bottom: G.systemDeep
}, Fn = { value: 0 }, In = { value: 1 }, Ln = { value: 1 }, Rn = { value: vn }, zn = { value: Cn };
function Bn(e) {
	Fn.value = e;
}
function Vn(e) {
	In.value = +!!e;
}
var Hn = .901, Un = "\nattribute vec4 _fig;\nattribute vec4 aGait;\nattribute vec4 aState;\nattribute float aFade;\nvarying float vFigFade;\nuniform vec4 uLegs;\nuniform vec4 uArms;\nuniform vec4 uHand;\nuniform vec4 uGaitK;\nuniform vec2 uNeck;\nuniform vec3 uSide;\nuniform float uFigTime;\nuniform float uFigMotion;\nuniform float uFigGait;\nuniform float uFigLive;\n\nconst float FIG_TAU = 6.28318530718;\nconst float THIGH_LIFT = 0.45;\nconst float FOOT_FOLLOW = 0.7;\nconst float ARM_LAG = 0.3;\nconst float ELBOW_REST = 0.12;\nconst float ELBOW_SWING = 0.22;\nconst float BAG_ARM = 0.3;\nconst float BAG_HANG = 0.85;\nconst float TWIST = 0.07;\nconst float LEAN = 0.05;\nconst float SWAY = 0.012;\n// Standing. Metres are for the 1.7 m figure, angles are radians.\nconst float IDLE_SWAY = 0.042;\n// How much further the hips travel when someone waiting in a line changes legs.\nconst float QUEUE_SWAY = 0.6;\nconst float IDLE_TWIST = 0.07;\nconst float IDLE_KNEE = 0.3;\nconst float HEAD_TURN = 0.6;\nconst float HEAD_NOD = 0.1;\nconst float BODY_FOLLOWS_HEAD = 0.22;\nconst float PHONE_SHARE = 0.4;\nconst float PHONE_ARM = 0.12;\nconst float PHONE_ELBOW = 1.7;\nconst float PHONE_ACROSS = 0.75;\nconst float PHONE_NOD = 0.38;\nconst float BROWSE_NOD = 0.15;\nconst float REACH_ARM = 0.62;\nconst float REACH_ELBOW = 0.8;\nconst float REACH_LEAN = 0.07;\n// Where the hands rest. An arm at rest hangs within HANG_SWING of straight down with the elbow let go.\nconst float HANG_SWING = 0.07;\nconst float HANG_ELBOW = 0.1;\n// Hands together in front of the body, and behind it: shoulder, elbow, and the forearm turned in across the body.\nconst float CLASP_ARM = 0.04;\nconst float CLASP_ELBOW = 0.28;\nconst float CLASP_IN = 0.62;\nconst float BEHIND_ARM = 0.36;\nconst float BEHIND_IN = 0.55;\n// A garment held up in both hands at a rack.\nconst float HOLD_ARM = 0.22;\nconst float HOLD_ELBOW = 0.8;\nconst float HOLD_IN = 0.75;\n// One foot a little ahead of the other.\nconst float STANCE = 0.09;\n\n// Fore and aft position of one foot through the cycle (-1 to 1) and its lift (0 to 1).\n// Planted for the first half, travelling back at a constant rate so it does not slide;\n// then a cubic swing that leaves and lands at the planted speed.\nvec2 figGait(float u) {\n  u = fract(u);\n  if (u < 0.5) return vec2(1.0 - 4.0 * u, 0.0);\n  float t = 2.0 * u - 1.0;\n  return vec2(((-8.0 * t + 12.0) * t - 2.0) * t - 1.0, sin(3.14159265359 * t));\n}\n\n// A slow wave that rests at either end and crosses over in a third of the time: people shift, then stay.\nfloat figHold(float x) {\n  return smoothstep(-0.5, 0.5, sin(x)) * 2.0 - 1.0;\n}\n\n// Turn about a sideways axis through pivot (height, fore and aft). Positive swings a hanging limb forward.\nvoid figTurn(inout vec3 p, inout vec3 n, vec2 pivot, float angle) {\n  float c = cos(angle);\n  float s = sin(angle);\n  vec2 d = p.yz - pivot;\n  p.yz = pivot + vec2(d.x * c + d.y * s, -d.x * s + d.y * c);\n  n.yz = vec2(n.y * c + n.z * s, -n.y * s + n.z * c);\n}\n\n// Turn about a fore and aft axis through pivot (sideways, height). Positive swings a hanging limb to the figure's left.\nvoid figRoll(inout vec3 p, inout vec3 n, vec2 pivot, float angle) {\n  float c = cos(angle);\n  float s = sin(angle);\n  vec2 d = p.xy - pivot;\n  p.xy = pivot + vec2(d.x * c - d.y * s, d.x * s + d.y * c);\n  n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c);\n}\n\n// Turn about the vertical through a point fore or aft of the centre line. Positive turns the front to the figure's left.\nvoid figYaw(inout vec3 p, inout vec3 n, float pivotZ, float angle) {\n  float c = cos(angle);\n  float s = sin(angle);\n  float dz = p.z - pivotZ;\n  p.xz = vec2(p.x * c + dz * s, pivotZ - p.x * s + dz * c);\n  n.xz = vec2(n.x * c + n.z * s, -n.x * s + n.z * c);\n}\n\nvoid figPose(inout vec3 p, inout vec3 n) {\n  vFigFade = aFade;\n  float limb = _fig.x;\n  float region = _fig.w;\n  float walk = aGait.y * uFigMotion * uFigGait;\n  float still = (1.0 - aGait.y) * uFigMotion;\n  float stride = aState.z;\n  float u = aGait.x;\n  float hipY = uLegs.x;\n  float leg = uLegs.w;\n  float halfStep = uGaitK.x * walk * stride;\n  bool isBag = region > 4.5 && region < 5.5;\n\n  // What this person does while standing. Everything runs off their own seed, so no two neighbours keep time.\n  float seed = aGait.w;\n  float t = uFigTime * uFigLive;\n  vec4 r = fract(sin(seed * vec4(12.9898, 78.233, 37.719, 94.673)) * 43758.5453);\n  float browse = clamp(aState.w, 0.0, 1.0);\n  float queue = clamp(-aState.w, 0.0, 1.0);\n  // Weight on one leg, then the other. Positive is onto the left leg. Someone kept waiting in a line shifts about\n  // twice as often as someone at a rack, and further, and looks about more: a queue seen from across the store\n  // has to read as people waiting, not as a row of posts. The two rhythms are blended by what the person is doing,\n  // never sped up or slowed down, so easing into the queue pose does not run the clock forward.\n  float shiftRest = figHold(t * (0.4 + 0.3 * r.x) + seed);\n  float shiftWait = figHold(t * (0.95 + 0.55 * r.x) + seed * 1.9);\n  float shift = mix(shiftRest, shiftWait, queue) * (0.55 + 0.45 * r.z);\n  float lookRest = 0.62 * figHold(t * (0.29 + 0.26 * r.y) + seed * 2.3) + 0.38 * sin(t * (0.71 + 0.3 * r.w) + seed * 5.1);\n  float lookWait = 0.7 * figHold(t * (0.62 + 0.4 * r.y) + seed * 2.3) + 0.3 * sin(t * (1.3 + 0.4 * r.w) + seed * 5.1);\n  float look = mix(lookRest, lookWait, queue);\n  // Some of the people waiting in a queue take out a phone for a while. Nobody does anywhere else: at a rack they reach for a garment.\n  float phone = step(r.y, PHONE_SHARE) * smoothstep(-0.25, 0.15, sin(t * 0.21 + seed * 3.7)) * queue;\n  float reach = browse * smoothstep(0.76, 0.94, sin(t * (0.52 + 0.3 * r.z) + seed * 4.3));\n  // At a rack about half the people, some of the time, hold a garment in both hands in front of them.\n  float hold = browse * step(0.45, r.w) * smoothstep(0.5, 0.8, sin(t * (0.23 + 0.12 * r.x) + seed * 6.1)) * (1.0 - reach);\n  // Away from the racks and with nothing to carry, each person has a habit: about a quarter fold their hands in\n  // front, one in six hold them behind the back, the rest let them hang. Staff stand with their hands behind them,\n  // which is how a member of staff is told from a customer in a line.\n  float settled = (1.0 - browse) * (1.0 - aState.x);\n  float resting = smoothstep(-0.5, -0.1, sin(t * 0.07 + seed * 2.9));\n  float clasp = step(PHONE_SHARE, r.y) * step(r.y, 0.66) * settled * resting * (1.0 - uSide.z);\n  float behind = max(step(0.84, r.y) * settled * resting, uSide.z);\n  float headYaw = still * HEAD_TURN * look * (0.55 + 0.45 * r.w) * (1.0 - 0.75 * phone) * (1.0 - 0.6 * reach);\n  float headNod = still * (HEAD_NOD * (r.z + 0.5 * sin(t * 0.47 + seed * 1.3)) + BROWSE_NOD * browse + PHONE_NOD * phone);\n  // The hand that is free: the one without the bag, otherwise this person's own.\n  float freeSide = aState.x > 0.5 ? uHand.z : (r.x < 0.5 ? 1.0 : -1.0);\n\n  // The bag folds away into the hand until the figure has paid: to a single point, so nothing of it is left to draw.\n  if (isBag) p = mix(vec3(uHand.w, uHand.xy), p, aState.x);\n  float restY = p.y;\n  float idleSway = IDLE_SWAY * (1.0 + QUEUE_SWAY * queue) * still * shift;\n  float walkSway = SWAY * walk * stride * sin(FIG_TAU * u);\n\n  if (limb > 0.5 && limb < 2.5) {\n    float legSide = limb > 1.5 ? -1.0 : 1.0;\n    vec2 foot = figGait(u + (limb > 1.5 ? 0.5 : 0.0));\n    // A short step bends the knee less. Standing, the leg that carries no weight is let go at the knee.\n    float gamma = uGaitK.y * walk * (0.45 + 0.55 * stride) * foot.y;\n    float slack = still * IDLE_KNEE * max(0.0, -shift * legSide);\n    // Nobody stands with their feet side by side: one is a little ahead, by person.\n    float stance = still * STANCE * (2.0 * r.w - 1.0) * legSide;\n    float beta = asin(clamp(halfStep * foot.x / leg, -0.95, 0.95)) + THIGH_LIFT * (gamma + slack) + stance;\n    // A planted shoe stays level on the floor; a lifted one hangs a little from the shin.\n    if (region > 3.5 && region < 4.5) {\n      float walking = beta - THIGH_LIFT * slack - gamma;\n      figTurn(p, n, vec2(uLegs.z, 0.0), -walking * (1.0 - FOOT_FOLLOW * foot.y) + (1.0 - THIGH_LIFT) * slack);\n    }\n    figTurn(p, n, vec2(uLegs.y, 0.0), -(gamma + slack) * _fig.z);\n    figTurn(p, n, vec2(hipY, 0.0), beta * _fig.y);\n    // Weight moves over the standing leg. Scaled by height, so the feet stay where they are.\n    p.x += (walkSway + idleSway) * uGaitK.w * clamp(restY / hipY, 0.0, 1.0);\n  } else {\n    float turn = smoothstep(hipY, uArms.x, restY);\n    if (limb > 2.5) {\n      float side = limb > 3.5 ? 1.0 : -1.0;\n      float swing = cos(FIG_TAU * u - ARM_LAG);\n      // The hand that carries the bag hardly swings, and stays down when standing.\n      float carries = aState.x * step(0.0, -side * uHand.z);\n      float ease = 1.0 - carries * (1.0 - BAG_ARM);\n      float hang = still * (1.0 - 0.8 * carries);\n      float own = side > 0.0 ? r.x : r.w;\n      float busy = step(0.0, side * freeSide);\n      float oneHand = busy * max(phone, reach);\n      float loose = (1.0 - clasp) * (1.0 - behind) * (1.0 - hold);\n      // Each person swings the arms a little more or less than the next, and carries the elbows differently.\n      float arm = side * uGaitK.z * walk * stride * swing * ease * (0.72 + 0.4 * r.z)\n        + hang * (loose * (HANG_SWING * (2.0 * own - 1.0) + 0.03 * sin(t * 0.53 + seed * (side + 2.0)))\n          + busy * (PHONE_ARM * phone + REACH_ARM * reach)\n          + (1.0 - oneHand) * (CLASP_ARM * clasp - BEHIND_ARM * behind + HOLD_ARM * hold));\n      float flex = walk * (ELBOW_REST * (0.6 + 0.8 * own) + ELBOW_SWING * stride * max(0.0, side * swing)) * ease\n        + hang * (0.03 + HANG_ELBOW * own * loose * (1.0 - oneHand)\n          + busy * (PHONE_ELBOW * phone + REACH_ELBOW * reach)\n          + (1.0 - oneHand) * (CLASP_ELBOW * clasp + HOLD_ELBOW * hold));\n      float across = hang * (1.0 - oneHand) * (CLASP_IN * clasp + BEHIND_IN * behind + HOLD_IN * hold);\n      if (isBag) figTurn(p, n, uHand.xy, -(arm + flex) * BAG_HANG);\n      figTurn(p, n, uArms.zw, flex * _fig.z);\n      // Folded hands: the forearm turns in across the body about the elbow.\n      figRoll(p, n, vec2(-side * uSide.y, uArms.z), side * across * _fig.z);\n      // A phone is held in front of the chest: the forearm turns in across the body.\n      float armX = -side * abs(uHand.w);\n      p.x -= armX;\n      figYaw(p, n, uArms.w, side * hang * busy * PHONE_ACROSS * phone * _fig.z);\n      p.x += armX;\n      figTurn(p, n, uArms.xy, arm * _fig.y);\n      turn = 1.0;\n    } else if (_fig.y > 0.0) {\n      // The head nods, then turns, about the middle of the neck. Hair and a scarf follow by their own share.\n      figTurn(p, n, uNeck, -headNod * _fig.y);\n      figYaw(p, n, uNeck.y, headYaw * _fig.y);\n    }\n    // Shoulders turn against the hips; standing figures turn slowly, and a little the way they look.\n    figYaw(p, n, 0.0, (TWIST * walk * stride * cos(FIG_TAU * u) + still * IDLE_TWIST * sin(t * 0.37 + seed * 1.7) + BODY_FOLLOWS_HEAD * headYaw) * turn);\n    figTurn(p, n, vec2(hipY, 0.0), LEAN * aGait.z * walk + REACH_LEAN * reach * still);\n    // The hips carry the weight across; the shoulders and head go half as far.\n    p.x += (walkSway + idleSway * (1.0 - 0.5 * turn)) * uGaitK.w;\n  }\n  // The hips drop as the legs spread, exactly enough to keep the planted foot on the floor.\n  float planted = halfStep * (1.0 - 2.0 * fract(2.0 * u));\n  p.y -= leg - sqrt(leg * leg - planted * planted);\n}\n", Wn = "\nvarying float vFigFade;\n", Gn = "\ndiffuseColor.a *= vFigFade;\n", Kn = "\nif (vFigFade < 0.995) {\n  float figScreen = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));\n  if (figScreen >= vFigFade) discard;\n}\n", qn = `
attribute vec4 aLook;
uniform vec3 uFigTones[26];
uniform vec3 uFigEmphasis;
uniform float uFigGhost;
varying vec3 vFigTone;

void figTone() {
  float region = _fig.w;
  int index = ${G.accent};
  if (region < 0.5) index = int(aLook.w + 0.5);
  else if (region < 1.5) index = int(aLook.z + 0.5);
  else if (region < 2.5) index = int(aLook.x + 0.5);
  else if (region < 3.5) index = int(aLook.y + 0.5);
  else if (region < 4.5) index = ${G.shoes};
  else if (region < 5.5) index = ${G.bag};
  vec3 tone = uFigTones[index];
  float light = dot(tone, vec3(0.2126, 0.7152, 0.0722));
  // Emphasis moves the clothes towards the blocked tone and leaves head and bag mostly alone, so it still reads as a person.
  // Pale cloth is moved further: at the same share it would stop at pink, which reads as a figure half faded out.
  float cloth = (region > 1.5 && region < 3.5) ? 1.0 : (region > 0.5 && region < 4.5) ? ${En.toFixed(2)} : 0.0;
  float share = mix(${wn.toFixed(2)}, ${Tn.toFixed(2)}, smoothstep(0.12, 0.5, light));
  tone = mix(tone, uFigEmphasis, clamp(aState.y, 0.0, 1.0) * cloth * share);
  // Held at the last seen place: the colour goes and every part is drawn in towards the uncertain grey, but a pale
  // shirt stays paler than dark trousers, so a held crowd is still separate people.
  float grey = dot(tone, vec3(0.2126, 0.7152, 0.0722));
  vec3 held = mix(vec3(grey), uFigTones[${G.ghost}], mix(${yn.toFixed(2)}, ${bn.toFixed(2)}, smoothstep(0.1, 0.6, grey)));
  vFigTone = mix(tone, held, uFigGhost);
}
`, Jn = `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  vec3 figToLight = normalize(vec3(directionalShadowMatrix[0][0].z, directionalShadowMatrix[0][1].z, directionalShadowMatrix[0][2].z));
  // The key light is always above the table, whichever way the depth row happens to point.
  if (figToLight.y < 0.0) figToLight = -figToLight;
  worldPosition.xyz += figToLight * ${.4.toFixed(2)};
#endif
`;
function Yn(e) {
	let t = e.pivots;
	return {
		uLegs: { value: new st(t.hip[0], t.knee[0], t.ankle[0], e.gait.legLength) },
		uArms: { value: new st(t.shoulder[0], t.shoulder[1], t.elbow[0], t.elbow[1]) },
		uHand: { value: new st(t.hand[0], t.hand[1], e.gait.bagSide, e.gait.bagX) },
		uGaitK: { value: new st(e.gait.halfStep, e.gait.kneeFlex, e.gait.armSwing, t.hip[0] / Hn) },
		uNeck: { value: new ot(t.neck[0], t.neck[1]) },
		uSide: { value: new F(e.arm.shoulderX, e.arm.elbowX, +(e.kind === "staff")) }
	};
}
function Xn(e, t) {
	let n = t.fading === !0 && !t.ghost, r = new P({
		roughness: t.ghost ? 1 : .66,
		metalness: 0,
		transparent: t.ghost || n,
		depthWrite: !0,
		opacity: 1
	}), i = Yn(e);
	return r.onBeforeCompile = (e) => {
		Object.assign(e.uniforms, i, {
			uFigTime: Fn,
			uFigMotion: In,
			uFigGait: Ln,
			uFigLive: { value: +!t.ghost },
			uFigTones: Rn,
			uFigEmphasis: zn,
			uFigGhost: { value: +!!t.ghost },
			uFigRim: { value: t.ghost ? xn : 0 }
		}), e.vertexShader = e.vertexShader.replace("#include <common>", `#include <common>\n${Un}\n${qn}`).replace("#include <beginnormal_vertex>", "vec3 figP = position;\nvec3 figN = normal;\nfigPose(figP, figN);\nfigTone();\nvec3 objectNormal = figN;").replace("#include <begin_vertex>", "vec3 transformed = figP;").replace("#include <shadowmap_vertex>", `${Jn}\n#include <shadowmap_vertex>`), e.fragmentShader = e.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vFigTone;\nuniform float uFigRim;\n${Wn}`).replace("#include <clipping_planes_fragment>", `${n ? "" : Kn}\n#include <clipping_planes_fragment>`).replace("#include <color_fragment>", `#include <color_fragment>\ndiffuseColor.rgb *= vFigTone;\n${n ? Gn : ""}`).replace("#include <opaque_fragment>", "outgoingLight += uFigRim * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5);\n#include <opaque_fragment>");
	}, r.customProgramCacheKey = () => n ? "omniflow-figure-fading" : "omniflow-figure", r;
}
function Zn(e) {
	let t = new ge(), n = Yn(e);
	return t.onBeforeCompile = (e) => {
		Object.assign(e.uniforms, n, {
			uFigTime: Fn,
			uFigMotion: In,
			uFigGait: Ln,
			uFigLive: { value: 1 }
		}), e.vertexShader = e.vertexShader.replace("#include <common>", `#include <common>\n${Un}`).replace("#include <begin_vertex>", "vec3 figP = position;\nvec3 figN = vec3(0.0, 1.0, 0.0);\nfigPose(figP, figN);\nvec3 transformed = figP;"), e.fragmentShader = e.fragmentShader.replace("#include <common>", `#include <common>\n${Wn}`).replace("#include <clipping_planes_fragment>", `${Kn}\n#include <clipping_planes_fragment>`);
	}, t.customProgramCacheKey = () => "omniflow-figure-depth", t;
}
// node_modules/three/examples/jsm/utils/BufferGeometryUtils.js
function Qn(e, t = !1) {
	let n = e[0].index !== null, r = new Set(Object.keys(e[0].attributes)), i = new Set(Object.keys(e[0].morphAttributes)), o = {}, s = {}, c = e[0].morphTargetsRelative, l = new a();
	l.morphTargetsRelative = c;
	let u = 0;
	for (let a = 0; a < e.length; ++a) {
		let d = e[a], f = 0, p = 0;
		if (n !== (d.index !== null)) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + a + ". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."), null;
		for (let e in d.attributes) {
			if (!r.has(e)) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + a + ". All geometries must have compatible attributes; make sure \"" + e + "\" attribute exists among all geometries, or in none of them."), null;
			o[e] === void 0 && (o[e] = []), o[e].push(d.attributes[e]), f++;
		}
		if (f !== r.size) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + a + ". Make sure all geometries have the same number of attributes."), null;
		if (c !== d.morphTargetsRelative) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + a + ". .morphTargetsRelative must be consistent throughout all geometries."), null;
		for (let t in d.morphAttributes) {
			if (!i.has(t)) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + a + ".  .morphAttributes must be consistent throughout all geometries."), null;
			if (d.morphAttributes[t].length !== e[0].morphAttributes[t].length) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + a + ". All geometries must have the same number of morph targets for the \"" + t + "\" morph attribute."), null;
			s[t] === void 0 && (s[t] = []), s[t].push(d.morphAttributes[t]), p++;
		}
		if (p !== i.size) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + a + ". Make sure all geometries have the same number of morph attributes."), null;
		if (t) {
			let e;
			if (n) e = d.index.count;
			else if (d.attributes.position !== void 0) e = d.attributes.position.count;
			else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + a + ". The geometry must have either an index or a position attribute"), null;
			l.addGroup(u, e, a), u += e;
		}
	}
	if (n) {
		let t = 0, n = [];
		for (let r = 0; r < e.length; ++r) {
			let i = e[r].index;
			for (let e = 0; e < i.count; ++e) n.push(i.getX(e) + t);
			t += e[r].attributes.position.count;
		}
		l.setIndex(n);
	}
	for (let e in o) {
		let t = $n(o[e]);
		if (!t) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + e + " attribute."), null;
		l.setAttribute(e, t);
	}
	for (let e in s) {
		let t = s[e][0].length;
		if (t !== 0) {
			l.morphAttributes = l.morphAttributes || {}, l.morphAttributes[e] = [];
			for (let n = 0; n < t; ++n) {
				let t = [];
				for (let r = 0; r < s[e].length; ++r) t.push(s[e][r][n]);
				let r = $n(t);
				if (!r) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + e + " morphAttribute."), null;
				l.morphAttributes[e].push(r);
			}
		}
	}
	return l;
}
function $n(e) {
	let t, n, r, a = -1, o = 0;
	for (let i = 0; i < e.length; ++i) {
		let s = e[i];
		if (t === void 0 && (t = s.array.constructor), t !== s.array.constructor) return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."), null;
		if (n === void 0 && (n = s.itemSize), n !== s.itemSize) return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."), null;
		if (r === void 0 && (r = s.normalized), r !== s.normalized) return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."), null;
		if (a === -1 && (a = s.gpuType), a !== s.gpuType) return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."), null;
		o += s.count * n;
	}
	let s = new t(o), c = new i(s, n, r), l = 0;
	for (let t = 0; t < e.length; ++t) {
		let r = e[t];
		if (r.isInterleavedBufferAttribute) {
			let e = l / n;
			for (let t = 0, i = r.count; t < i; t++) for (let i = 0; i < n; i++) {
				let n = r.getComponent(t, i);
				c.setComponent(t + e, i, n);
			}
		} else s.set(r.array, l);
		l += r.count * n;
	}
	return a !== void 0 && (c.gpuType = a), c;
}
function er(e, t) {
	if (t === at) return console.warn("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles."), e;
	if (t === rt || t === it) {
		let n = e.getIndex();
		if (n === null) {
			let t = [], r = e.getAttribute("position");
			if (r !== void 0) {
				for (let e = 0; e < r.count; e++) t.push(e);
				e.setIndex(t), n = e.getIndex();
			} else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible."), e;
		}
		let r = n.count - 2, i = [];
		if (t === rt) for (let e = 1; e <= r; e++) i.push(n.getX(0)), i.push(n.getX(e)), i.push(n.getX(e + 1));
		else for (let e = 0; e < r; e++) e % 2 == 0 ? (i.push(n.getX(e)), i.push(n.getX(e + 1)), i.push(n.getX(e + 2))) : (i.push(n.getX(e + 2)), i.push(n.getX(e + 1)), i.push(n.getX(e)));
		return i.length / 3 !== r && console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles."), e.setIndex(i), e.clearGroups(), e;
	}
	return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:", t), e;
}
// node_modules/three/examples/jsm/utils/SkeletonUtils.js
function tr(e) {
	let t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), r = e.clone();
	return nr(e, r, function(e, r) {
		t.set(r, e), n.set(e, r);
	}), r.traverse(function(e) {
		if (!e.isSkinnedMesh) return;
		let r = e, i = t.get(e), a = i.skeleton.bones;
		r.skeleton = i.skeleton.clone(), r.bindMatrix.copy(i.bindMatrix), r.skeleton.bones = a.map(function(e) {
			return n.get(e);
		}), r.bind(r.skeleton, r.bindMatrix);
	}), r;
}
function nr(e, t, n) {
	n(e, t);
	for (let r = 0; r < e.children.length; r++) nr(e.children[r], t.children[r], n);
}
// node_modules/three/examples/jsm/loaders/GLTFLoader.js
var rr = class extends ce {
	constructor(e) {
		super(e), this.dracoLoader = null, this.ktx2Loader = null, this.meshoptDecoder = null, this.pluginCallbacks = [], this.register(function(e) {
			return new cr(e);
		}), this.register(function(e) {
			return new lr(e);
		}), this.register(function(e) {
			return new ur(e);
		}), this.register(function(e) {
			return new yr(e);
		}), this.register(function(e) {
			return new br(e);
		}), this.register(function(e) {
			return new xr(e);
		}), this.register(function(e) {
			return new fr(e);
		}), this.register(function(e) {
			return new pr(e);
		}), this.register(function(e) {
			return new mr(e);
		}), this.register(function(e) {
			return new hr(e);
		}), this.register(function(e) {
			return new sr(e);
		}), this.register(function(e) {
			return new gr(e);
		}), this.register(function(e) {
			return new dr(e);
		}), this.register(function(e) {
			return new vr(e);
		}), this.register(function(e) {
			return new _r(e);
		}), this.register(function(e) {
			return new ar(e);
		}), this.register(function(e) {
			return new Sr(e, q.EXT_MESHOPT_COMPRESSION);
		}), this.register(function(e) {
			return new Sr(e, q.KHR_MESHOPT_COMPRESSION);
		}), this.register(function(e) {
			return new Cr(e);
		});
	}
	load(e, t, n, r) {
		let i = this, a;
		if (this.resourcePath !== "") a = this.resourcePath;
		else if (this.path !== "") {
			let t = le.extractUrlBase(e);
			a = le.resolveURL(t, this.path);
		} else a = le.extractUrlBase(e);
		this.manager.itemStart(e);
		let o = function(t) {
			r ? r(t) : console.error(t), i.manager.itemError(e), i.manager.itemEnd(e);
		}, s = new v(this.manager);
		s.setPriority(this.priority), s.setCache(this.cache), s.setPath(this.path), s.setResponseType("arraybuffer"), s.setRequestHeader(this.requestHeader), s.setWithCredentials(this.withCredentials), s.load(e, function(n) {
			try {
				i.parse(n, a, function(n) {
					t(n), i.manager.itemEnd(e);
				}, o);
			} catch (e) {
				o(e);
			}
		}, n, o);
	}
	setDRACOLoader(e) {
		return this.dracoLoader = e, this;
	}
	setKTX2Loader(e) {
		return this.ktx2Loader = e, this;
	}
	setMeshoptDecoder(e) {
		return this.meshoptDecoder = e, this;
	}
	register(e) {
		return this.pluginCallbacks.indexOf(e) === -1 && this.pluginCallbacks.push(e), this;
	}
	unregister(e) {
		return this.pluginCallbacks.indexOf(e) !== -1 && this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e), 1), this;
	}
	parse(e, t, n, r) {
		let i, a = {}, o = {}, s = new TextDecoder();
		if (typeof e == "string") i = JSON.parse(e);
		else if (e instanceof ArrayBuffer) {
			if (s.decode(new Uint8Array(e, 0, 4)) === wr) {
				try {
					a[q.KHR_BINARY_GLTF] = new Dr(e);
				} catch (e) {
					r && r(e);
					return;
				}
				i = JSON.parse(a[q.KHR_BINARY_GLTF].content);
			} else i = JSON.parse(s.decode(e));
		} else i = e;
		if (i.asset === void 0 || i.asset.version[0] < 2) {
			r && r(/* @__PURE__ */ Error("THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported."));
			return;
		}
		let c = new $r(i, {
			path: t || this.resourcePath || "",
			crossOrigin: this.crossOrigin,
			priority: this.priority,
			cache: this.cache,
			withCredentials: this.withCredentials,
			requestHeader: this.requestHeader,
			manager: this.manager,
			ktx2Loader: this.ktx2Loader,
			meshoptDecoder: this.meshoptDecoder
		});
		c.fileLoader.setRequestHeader(this.requestHeader);
		for (let e = 0; e < this.pluginCallbacks.length; e++) {
			let t = this.pluginCallbacks[e](c);
			t.name || console.error("THREE.GLTFLoader: Invalid plugin found: missing name"), o[t.name] = t, a[t.name] = !0;
		}
		if (i.extensionsUsed) for (let e = 0; e < i.extensionsUsed.length; ++e) {
			let t = i.extensionsUsed[e], n = i.extensionsRequired || [];
			switch (t) {
				case q.KHR_MATERIALS_UNLIT:
					a[t] = new or();
					break;
				case q.KHR_DRACO_MESH_COMPRESSION:
					a[t] = new Or(i, this.dracoLoader);
					break;
				case q.KHR_TEXTURE_TRANSFORM:
					a[t] = new kr();
					break;
				case q.KHR_MESH_QUANTIZATION:
					a[t] = new Ar();
					break;
				default: n.indexOf(t) >= 0 && o[t] === void 0 && console.warn("THREE.GLTFLoader: Unknown extension \"" + t + "\".");
			}
		}
		c.setExtensions(a), c.setPlugins(o), c.parse(n, r);
	}
	parseAsync(e, t) {
		let n = this;
		return new Promise(function(r, i) {
			n.parse(e, t, r, i);
		});
	}
};
function ir() {
	let e = {};
	return {
		get: function(t) {
			return e[t];
		},
		add: function(t, n) {
			e[t] = n;
		},
		remove: function(t) {
			delete e[t];
		},
		removeAll: function() {
			e = {};
		}
	};
}
function K(e, t, n) {
	let r = e.json.materials[t];
	return r.extensions && r.extensions[n] ? r.extensions[n] : null;
}
var q = {
	KHR_BINARY_GLTF: "KHR_binary_glTF",
	KHR_DRACO_MESH_COMPRESSION: "KHR_draco_mesh_compression",
	KHR_LIGHTS_PUNCTUAL: "KHR_lights_punctual",
	KHR_MATERIALS_CLEARCOAT: "KHR_materials_clearcoat",
	KHR_MATERIALS_DIFFUSE_ROUGHNESS: "KHR_materials_diffuse_roughness",
	KHR_MATERIALS_DISPERSION: "KHR_materials_dispersion",
	KHR_MATERIALS_IOR: "KHR_materials_ior",
	KHR_MATERIALS_SHEEN: "KHR_materials_sheen",
	KHR_MATERIALS_SPECULAR: "KHR_materials_specular",
	KHR_MATERIALS_TRANSMISSION: "KHR_materials_transmission",
	KHR_MATERIALS_IRIDESCENCE: "KHR_materials_iridescence",
	KHR_MATERIALS_ANISOTROPY: "KHR_materials_anisotropy",
	KHR_MATERIALS_UNLIT: "KHR_materials_unlit",
	KHR_MATERIALS_VOLUME: "KHR_materials_volume",
	KHR_TEXTURE_BASISU: "KHR_texture_basisu",
	KHR_TEXTURE_TRANSFORM: "KHR_texture_transform",
	KHR_MESH_QUANTIZATION: "KHR_mesh_quantization",
	KHR_MATERIALS_EMISSIVE_STRENGTH: "KHR_materials_emissive_strength",
	EXT_MATERIALS_BUMP: "EXT_materials_bump",
	EXT_TEXTURE_WEBP: "EXT_texture_webp",
	EXT_TEXTURE_AVIF: "EXT_texture_avif",
	EXT_MESHOPT_COMPRESSION: "EXT_meshopt_compression",
	KHR_MESHOPT_COMPRESSION: "KHR_meshopt_compression",
	EXT_MESH_GPU_INSTANCING: "EXT_mesh_gpu_instancing"
}, ar = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_LIGHTS_PUNCTUAL, this.cache = {
			refs: {},
			uses: {}
		};
	}
	_markDefs() {
		let e = this.parser, t = this.parser.json.nodes || [];
		for (let n = 0, r = t.length; n < r; n++) {
			let r = t[n];
			r.extensions && r.extensions[this.name] && r.extensions[this.name].light !== void 0 && e._addNodeRef(this.cache, r.extensions[this.name].light);
		}
	}
	_loadLight(e) {
		let t = this.parser, n = "light:" + e, r = t.cache.get(n);
		if (r) return r;
		let i = t.json, a = ((i.extensions && i.extensions[this.name] || {}).lights || [])[e], o, s = new l(0xffffff);
		a.color !== void 0 && s.setRGB(a.color[0], a.color[1], a.color[2], se);
		let c = a.range === void 0 ? 0 : a.range;
		switch (a.type) {
			case "directional":
				o = new p(s), o.target.position.set(0, 0, -1), o.add(o.target);
				break;
			case "point":
				o = new je(s), o.distance = c;
				break;
			case "spot":
				o = new Qe(s), o.distance = c, a.spot = a.spot || {}, a.spot.innerConeAngle = a.spot.innerConeAngle === void 0 ? 0 : a.spot.innerConeAngle, a.spot.outerConeAngle = a.spot.outerConeAngle === void 0 ? Math.PI / 4 : a.spot.outerConeAngle, o.angle = a.spot.outerConeAngle, o.penumbra = 1 - a.spot.innerConeAngle / a.spot.outerConeAngle, o.target.position.set(0, 0, -1), o.add(o.target);
				break;
			default: throw Error("THREE.GLTFLoader: Unexpected light type: " + a.type);
		}
		return o.position.set(0, 0, 0), Gr(o, a), a.intensity !== void 0 && (o.intensity = a.intensity), o.name = t.createUniqueName(a.name || "light_" + e), r = Promise.resolve(o), t.cache.add(n, r), r;
	}
	getDependency(e, t) {
		if (e === "light") return this._loadLight(t);
	}
	createNodeAttachment(e) {
		let t = this, n = this.parser, r = n.json.nodes[e], i = (r.extensions && r.extensions[this.name] || {}).light;
		return i === void 0 ? null : this._loadLight(i).then(function(e) {
			return n._getNodeRef(t.cache, i, e);
		});
	}
}, or = class {
	constructor() {
		this.name = q.KHR_MATERIALS_UNLIT;
	}
	getMaterialType() {
		return he;
	}
	extendParams(e, t, n) {
		let r = [];
		e.color = new l(1, 1, 1), e.opacity = 1;
		let i = t.pbrMetallicRoughness;
		if (i) {
			if (Array.isArray(i.baseColorFactor)) {
				let t = i.baseColorFactor;
				e.color.setRGB(t[0], t[1], t[2], se), e.opacity = t[3];
			}
			i.baseColorTexture !== void 0 && r.push(n.assignTexture(e, "map", i.baseColorTexture, He));
		}
		return Promise.all(r);
	}
}, sr = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_MATERIALS_EMISSIVE_STRENGTH;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		return n === null || n.emissiveStrength !== void 0 && (t.emissiveIntensity = n.emissiveStrength), Promise.resolve();
	}
}, cr = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_MATERIALS_CLEARCOAT;
	}
	getMaterialType(e) {
		return K(this.parser, e, this.name) === null ? null : _e;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		if (n === null) return Promise.resolve();
		let r = [];
		if (n.clearcoatFactor !== void 0 && (t.clearcoat = n.clearcoatFactor), n.clearcoatTexture !== void 0 && r.push(this.parser.assignTexture(t, "clearcoatMap", n.clearcoatTexture)), n.clearcoatRoughnessFactor !== void 0 && (t.clearcoatRoughness = n.clearcoatRoughnessFactor), n.clearcoatRoughnessTexture !== void 0 && r.push(this.parser.assignTexture(t, "clearcoatRoughnessMap", n.clearcoatRoughnessTexture)), n.clearcoatNormalTexture !== void 0 && (r.push(this.parser.assignTexture(t, "clearcoatNormalMap", n.clearcoatNormalTexture)), n.clearcoatNormalTexture.scale !== void 0)) {
			let e = n.clearcoatNormalTexture.scale;
			t.clearcoatNormalScale = new ot(e, e);
		}
		return Promise.all(r);
	}
}, lr = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_MATERIALS_DIFFUSE_ROUGHNESS;
	}
	getMaterialType(e) {
		return K(this.parser, e, this.name) === null ? null : _e;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		if (n === null) return Promise.resolve();
		let r = [];
		return t.diffuseRoughness = n.diffuseRoughnessFactor === void 0 ? 0 : n.diffuseRoughnessFactor, n.diffuseRoughnessTexture !== void 0 && r.push(this.parser.assignTexture(t, "diffuseRoughnessMap", n.diffuseRoughnessTexture)), Promise.all(r);
	}
}, ur = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_MATERIALS_DISPERSION;
	}
	getMaterialType(e) {
		return K(this.parser, e, this.name) === null ? null : _e;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		return n === null || (t.dispersion = n.dispersion === void 0 ? 0 : n.dispersion), Promise.resolve();
	}
}, dr = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_MATERIALS_IRIDESCENCE;
	}
	getMaterialType(e) {
		return K(this.parser, e, this.name) === null ? null : _e;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		if (n === null) return Promise.resolve();
		let r = [];
		return n.iridescenceFactor !== void 0 && (t.iridescence = n.iridescenceFactor), n.iridescenceTexture !== void 0 && r.push(this.parser.assignTexture(t, "iridescenceMap", n.iridescenceTexture)), n.iridescenceIor !== void 0 && (t.iridescenceIOR = n.iridescenceIor), n.iridescenceThicknessMinimum !== void 0 && (t.iridescenceThicknessMinimum = n.iridescenceThicknessMinimum), n.iridescenceThicknessMaximum !== void 0 && (t.iridescenceThicknessMaximum = n.iridescenceThicknessMaximum), n.iridescenceThicknessTexture !== void 0 && r.push(this.parser.assignTexture(t, "iridescenceThicknessMap", n.iridescenceThicknessTexture)), Promise.all(r);
	}
}, fr = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_MATERIALS_SHEEN;
	}
	getMaterialType(e) {
		return K(this.parser, e, this.name) === null ? null : _e;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		if (n === null) return Promise.resolve();
		let r = [];
		if (t.sheenColor = new l(0, 0, 0), t.sheenRoughness = 0, t.sheen = 1, n.sheenColorFactor !== void 0) {
			let e = n.sheenColorFactor;
			t.sheenColor.setRGB(e[0], e[1], e[2], se);
		}
		return n.sheenRoughnessFactor !== void 0 && (t.sheenRoughness = n.sheenRoughnessFactor), n.sheenColorTexture !== void 0 && r.push(this.parser.assignTexture(t, "sheenColorMap", n.sheenColorTexture, He)), n.sheenRoughnessTexture !== void 0 && r.push(this.parser.assignTexture(t, "sheenRoughnessMap", n.sheenRoughnessTexture)), Promise.all(r);
	}
}, pr = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_MATERIALS_TRANSMISSION;
	}
	getMaterialType(e) {
		return K(this.parser, e, this.name) === null ? null : _e;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		if (n === null) return Promise.resolve();
		let r = [];
		return n.transmissionFactor !== void 0 && (t.transmission = n.transmissionFactor), n.transmissionTexture !== void 0 && r.push(this.parser.assignTexture(t, "transmissionMap", n.transmissionTexture)), Promise.all(r);
	}
}, mr = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_MATERIALS_VOLUME;
	}
	getMaterialType(e) {
		return K(this.parser, e, this.name) === null ? null : _e;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		if (n === null) return Promise.resolve();
		let r = [];
		t.thickness = n.thicknessFactor === void 0 ? 0 : n.thicknessFactor, n.thicknessTexture !== void 0 && r.push(this.parser.assignTexture(t, "thicknessMap", n.thicknessTexture)), t.attenuationDistance = n.attenuationDistance || 1e400;
		let i = n.attenuationColor || [
			1,
			1,
			1
		];
		return t.attenuationColor = new l().setRGB(i[0], i[1], i[2], se), Promise.all(r);
	}
}, hr = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_MATERIALS_IOR;
	}
	getMaterialType(e) {
		return K(this.parser, e, this.name) === null ? null : _e;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		return n === null || (t.ior = n.ior === void 0 ? 1.5 : n.ior, t.ior === 0 && (t.ior = 1e3)), Promise.resolve();
	}
}, gr = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_MATERIALS_SPECULAR;
	}
	getMaterialType(e) {
		return K(this.parser, e, this.name) === null ? null : _e;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		if (n === null) return Promise.resolve();
		let r = [];
		t.specularIntensity = n.specularFactor === void 0 ? 1 : n.specularFactor, n.specularTexture !== void 0 && r.push(this.parser.assignTexture(t, "specularIntensityMap", n.specularTexture));
		let i = n.specularColorFactor || [
			1,
			1,
			1
		];
		return t.specularColor = new l().setRGB(i[0], i[1], i[2], se), n.specularColorTexture !== void 0 && r.push(this.parser.assignTexture(t, "specularColorMap", n.specularColorTexture, He)), Promise.all(r);
	}
}, _r = class {
	constructor(e) {
		this.parser = e, this.name = q.EXT_MATERIALS_BUMP;
	}
	getMaterialType(e) {
		return K(this.parser, e, this.name) === null ? null : _e;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		if (n === null) return Promise.resolve();
		let r = [];
		return t.bumpScale = n.bumpFactor === void 0 ? 1 : n.bumpFactor, n.bumpTexture !== void 0 && r.push(this.parser.assignTexture(t, "bumpMap", n.bumpTexture)), Promise.all(r);
	}
}, vr = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_MATERIALS_ANISOTROPY;
	}
	getMaterialType(e) {
		return K(this.parser, e, this.name) === null ? null : _e;
	}
	extendMaterialParams(e, t) {
		let n = K(this.parser, e, this.name);
		if (n === null) return Promise.resolve();
		let r = [];
		return n.anisotropyStrength !== void 0 && (t.anisotropy = n.anisotropyStrength), n.anisotropyRotation !== void 0 && (t.anisotropyRotation = n.anisotropyRotation), n.anisotropyTexture !== void 0 && r.push(this.parser.assignTexture(t, "anisotropyMap", n.anisotropyTexture)), Promise.all(r);
	}
}, yr = class {
	constructor(e) {
		this.parser = e, this.name = q.KHR_TEXTURE_BASISU;
	}
	loadTexture(e) {
		let t = this.parser, n = t.json, r = n.textures[e];
		if (!r.extensions || !r.extensions[this.name]) return null;
		let i = r.extensions[this.name], a = t.options.ktx2Loader;
		if (!a) {
			if (n.extensionsRequired && n.extensionsRequired.indexOf(this.name) >= 0) throw Error("THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures");
			return null;
		}
		return t.loadTextureImage(e, i.source, a);
	}
}, br = class {
	constructor(e) {
		this.parser = e, this.name = q.EXT_TEXTURE_WEBP;
	}
	loadTexture(e) {
		let t = this.name, n = this.parser, r = n.json, i = r.textures[e];
		if (!i.extensions || !i.extensions[t]) return null;
		let a = i.extensions[t], o = r.images[a.source], s = n.textureLoader;
		if (o.uri) {
			let e = n.options.manager.getHandler(o.uri);
			e !== null && (s = e);
		}
		return n.loadTextureImage(e, a.source, s);
	}
}, xr = class {
	constructor(e) {
		this.parser = e, this.name = q.EXT_TEXTURE_AVIF;
	}
	loadTexture(e) {
		let t = this.name, n = this.parser, r = n.json, i = r.textures[e];
		if (!i.extensions || !i.extensions[t]) return null;
		let a = i.extensions[t], o = r.images[a.source], s = n.textureLoader;
		if (o.uri) {
			let e = n.options.manager.getHandler(o.uri);
			e !== null && (s = e);
		}
		return n.loadTextureImage(e, a.source, s);
	}
}, Sr = class {
	constructor(e, t) {
		this.name = t, this.parser = e;
	}
	loadBufferView(e) {
		let t = this.parser.json, n = t.bufferViews[e];
		if (n.extensions && n.extensions[this.name]) {
			let e = n.extensions[this.name], r = this.parser.getDependency("buffer", e.buffer), i = this.parser.options.meshoptDecoder;
			if (!i || !i.supported) {
				if (t.extensionsRequired && t.extensionsRequired.indexOf(this.name) >= 0) throw Error("THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files");
				return null;
			}
			return r.then(function(t) {
				let n = e.byteOffset || 0, r = e.byteLength || 0, a = e.count, o = e.byteStride, s = new Uint8Array(t, n, r);
				return i.decodeGltfBufferAsync ? i.decodeGltfBufferAsync(a, o, s, e.mode, e.filter).then(function(e) {
					return e.buffer;
				}) : i.ready.then(function() {
					let t = new ArrayBuffer(a * o);
					return i.decodeGltfBuffer(new Uint8Array(t), a, o, s, e.mode, e.filter), t;
				});
			});
		}
		return null;
	}
}, Cr = class {
	constructor(e) {
		this.name = q.EXT_MESH_GPU_INSTANCING, this.parser = e;
	}
	createNodeMesh(e) {
		let t = this.parser.json, n = t.nodes[e];
		if (!n.extensions || !n.extensions[this.name] || n.mesh === void 0) return null;
		let r = t.meshes[n.mesh];
		for (let e of r.primitives) if (e.mode !== Pr.TRIANGLES && e.mode !== Pr.TRIANGLE_STRIP && e.mode !== Pr.TRIANGLE_FAN && e.mode !== void 0) return null;
		let i = n.extensions[this.name].attributes, o = [], s = {};
		for (let e in i) o.push(this.parser.getDependency("accessor", i[e]).then((t) => (s[e] = t, s[e])));
		return o.length < 1 ? null : (o.push(this.parser.createNodeMesh(e)), Promise.all(o).then((e) => {
			let t = e.pop(), n = t.isGroup ? t.children : [t], r = e[0].count, i = [];
			for (let e of n) {
				let t = new me(), n = new F(), o = new Fe(), c = new F(1, 1, 1), l = new D(e.geometry, e.material, r);
				for (let e = 0; e < r; e++) s.TRANSLATION && n.fromBufferAttribute(s.TRANSLATION, e), s.ROTATION && o.fromBufferAttribute(s.ROTATION, e), s.SCALE && c.fromBufferAttribute(s.SCALE, e), l.setMatrixAt(e, t.compose(n, o, c));
				let u = null;
				for (let e in s) if (e === "_COLOR_0") {
					let t = s[e];
					l.instanceColor = new T(t.array, t.itemSize, t.normalized);
				} else if (e !== "TRANSLATION" && e !== "ROTATION" && e !== "SCALE") {
					if (u === null) {
						let e = l.geometry;
						u = new a(), u.name = e.name;
						for (let t in e.attributes) u.setAttribute(t, e.attributes[t]);
						for (let t in e.morphAttributes) u.morphAttributes[t] = e.morphAttributes[t];
						e.index !== null && u.setIndex(e.index), u.morphTargetsRelative = e.morphTargetsRelative;
						for (let t of e.groups) u.addGroup(t.start, t.count, t.materialIndex);
						e.boundingBox !== null && (u.boundingBox = e.boundingBox.clone()), e.boundingSphere !== null && (u.boundingSphere = e.boundingSphere.clone()), u.drawRange.start = e.drawRange.start, u.drawRange.count = e.drawRange.count, u.userData = Object.assign({}, e.userData), l.geometry = u;
					}
					let t = s[e];
					u.setAttribute(e, new T(t.array, t.itemSize, t.normalized));
				}
				Te.prototype.copy.call(l, e), this.parser.assignFinalMaterial(l), i.push(l);
			}
			return t.isGroup ? (t.clear(), t.add(...i), t) : i[0];
		}));
	}
}, wr = "glTF", Tr = 12, Er = {
	JSON: 0x4e4f534a,
	BIN: 5130562
}, Dr = class {
	constructor(e) {
		this.name = q.KHR_BINARY_GLTF, this.content = null, this.body = null;
		let t = new DataView(e, 0, Tr), n = new TextDecoder();
		if (this.header = {
			magic: n.decode(new Uint8Array(e.slice(0, 4))),
			version: t.getUint32(4, !0),
			length: t.getUint32(8, !0)
		}, this.header.magic !== wr) throw Error("THREE.GLTFLoader: Unsupported glTF-Binary header.");
		if (this.header.version < 2) throw Error("THREE.GLTFLoader: Legacy binary file detected.");
		let r = this.header.length - Tr, i = new DataView(e, Tr), a = 0;
		for (; a < r;) {
			let t = i.getUint32(a, !0);
			a += 4;
			let r = i.getUint32(a, !0);
			if (a += 4, r === Er.JSON) {
				let r = new Uint8Array(e, Tr + a, t);
				this.content = n.decode(r);
			} else if (r === Er.BIN) {
				let n = Tr + a;
				this.body = e.slice(n, n + t);
			}
			a += t;
		}
		if (this.content === null) throw Error("THREE.GLTFLoader: JSON content not found.");
	}
}, Or = class {
	constructor(e, t) {
		if (!t) throw Error("THREE.GLTFLoader: No DRACOLoader instance provided.");
		this.name = q.KHR_DRACO_MESH_COMPRESSION, this.json = e, this.dracoLoader = t, this.dracoLoader.preload();
	}
	decodePrimitive(e, t) {
		let n = this.json, r = this.dracoLoader, i = e.extensions[this.name].bufferView, a = e.extensions[this.name].attributes, o = {}, s = {}, c = {};
		for (let e in a) {
			let t = zr[e] || e.toLowerCase();
			o[t] = a[e];
		}
		for (let t in e.attributes) {
			let r = zr[t] || t.toLowerCase();
			if (a[t] !== void 0) {
				let i = n.accessors[e.attributes[t]];
				c[r] = Fr[i.componentType].name, s[r] = i.normalized === !0;
			}
		}
		return t.getDependency("bufferView", i).then(function(e) {
			return new Promise(function(t, n) {
				r.decodeDracoFile(e, function(e) {
					for (let t in e.attributes) {
						let n = e.attributes[t], r = s[t];
						r !== void 0 && (n.normalized = r);
					}
					t(e);
				}, o, c, se, n);
			});
		});
	}
}, kr = class {
	constructor() {
		this.name = q.KHR_TEXTURE_TRANSFORM;
	}
	extendTexture(e, t) {
		if ((t.texCoord === void 0 || t.texCoord === e.channel) && t.offset === void 0 && t.rotation === void 0 && t.scale === void 0) return e;
		if (e = e.clone(), t.texCoord !== void 0 && (e.channel = t.texCoord), t.offset !== void 0 && e.offset.fromArray(t.offset), t.rotation !== void 0 && (e.rotation = t.rotation), t.scale !== void 0 && e.repeat.fromArray(t.scale), t.rotation !== void 0) {
			let t = Math.cos(e.rotation), n = Math.sin(e.rotation);
			e.matrix.set(e.repeat.x * t, e.repeat.y * n, e.offset.x, -e.repeat.x * n, e.repeat.y * t, e.offset.y, 0, 0, 1), e.matrixAutoUpdate = !1;
		}
		return e.needsUpdate = !0, e;
	}
}, Ar = class {
	constructor() {
		this.name = q.KHR_MESH_QUANTIZATION;
	}
}, jr = class extends A {
	constructor(e, t, n, r) {
		super(e, t, n, r);
	}
	copySampleValue_(e) {
		let t = this.resultBuffer, n = this.sampleValues, r = this.valueSize, i = e * r * 3 + r;
		for (let e = 0; e !== r; e++) t[e] = n[i + e];
		return t;
	}
	interpolate_(e, t, n, r) {
		let i = this.resultBuffer, a = this.sampleValues, o = this.valueSize, s = o * 2, c = o * 3, l = r - t, u = (n - t) / l, d = u * u, f = d * u, p = e * c, m = p - c, h = -2 * f + 3 * d, g = f - d, _ = 1 - h, v = g - d + u;
		for (let e = 0; e !== o; e++) {
			let t = a[m + e + o], n = a[m + e + s] * l, r = a[p + e + o], c = a[p + e] * l;
			i[e] = _ * t + v * n + h * r + g * c;
		}
		return i;
	}
}, Mr = new Fe(), Nr = class extends jr {
	interpolate_(e, t, n, r) {
		let i = super.interpolate_(e, t, n, r);
		return Mr.fromArray(i).normalize().toArray(i), i;
	}
}, Pr = {
	FLOAT: 5126,
	FLOAT_MAT3: 35675,
	FLOAT_MAT4: 35676,
	FLOAT_VEC2: 35664,
	FLOAT_VEC3: 35665,
	FLOAT_VEC4: 35666,
	LINEAR: 9729,
	REPEAT: 10497,
	SAMPLER_2D: 35678,
	POINTS: 0,
	LINES: 1,
	LINE_LOOP: 2,
	LINE_STRIP: 3,
	TRIANGLES: 4,
	TRIANGLE_STRIP: 5,
	TRIANGLE_FAN: 6,
	UNSIGNED_BYTE: 5121,
	UNSIGNED_SHORT: 5123
}, Fr = {
	5120: Int8Array,
	5121: Uint8Array,
	5122: Int16Array,
	5123: Uint16Array,
	5125: Uint32Array,
	5126: Float32Array
}, Ir = {
	9728: ye,
	9729: M,
	9984: xe,
	9985: oe,
	9986: be,
	9987: ae
}, Lr = {
	33071: c,
	33648: ve,
	10497: Ve
}, Rr = {
	SCALAR: 1,
	VEC2: 2,
	VEC3: 3,
	VEC4: 4,
	MAT2: 4,
	MAT3: 9,
	MAT4: 16
}, zr = {
	POSITION: "position",
	NORMAL: "normal",
	TANGENT: "tangent",
	TEXCOORD_0: "uv",
	TEXCOORD_1: "uv1",
	TEXCOORD_2: "uv2",
	TEXCOORD_3: "uv3",
	COLOR_0: "color",
	WEIGHTS_0: "skinWeight",
	JOINTS_0: "skinIndex"
}, Br = {
	scale: "scale",
	translation: "position",
	rotation: "quaternion",
	weights: "morphTargetInfluences"
}, Vr = {
	CUBICSPLINE: void 0,
	LINEAR: j,
	STEP: ee
}, Hr = {
	OPAQUE: "OPAQUE",
	MASK: "MASK",
	BLEND: "BLEND"
};
function Ur(e) {
	return e.DefaultMaterial === void 0 && (e.DefaultMaterial = new P({
		color: 0xffffff,
		emissive: 0,
		metalness: 1,
		roughness: 1,
		transparent: !1,
		depthTest: !0,
		side: y
	})), e.DefaultMaterial;
}
function Wr(e, t, n) {
	for (let r in n.extensions) e[r] === void 0 && (t.userData.gltfExtensions = t.userData.gltfExtensions || {}, t.userData.gltfExtensions[r] = n.extensions[r]);
}
function Gr(e, t) {
	t.extras !== void 0 && (typeof t.extras == "object" ? Object.assign(e.userData, t.extras) : console.warn("THREE.GLTFLoader: Ignoring primitive type .extras, " + t.extras));
}
function Kr(e, t, n) {
	let r = !1, i = !1, a = !1;
	for (let e = 0, n = t.length; e < n; e++) {
		let n = t[e];
		if (n.POSITION !== void 0 && (r = !0), n.NORMAL !== void 0 && (i = !0), n.COLOR_0 !== void 0 && (a = !0), r && i && a) break;
	}
	if (!r && !i && !a) return Promise.resolve(e);
	let o = [], s = [], c = [];
	for (let l = 0, u = t.length; l < u; l++) {
		let u = t[l];
		if (r) {
			let t = u.POSITION === void 0 ? e.attributes.position : n.getDependency("accessor", u.POSITION);
			o.push(t);
		}
		if (i) {
			let t = u.NORMAL === void 0 ? e.attributes.normal : n.getDependency("accessor", u.NORMAL);
			s.push(t);
		}
		if (a) {
			let t = u.COLOR_0 === void 0 ? e.attributes.color : n.getDependency("accessor", u.COLOR_0);
			c.push(t);
		}
	}
	return Promise.all([
		Promise.all(o),
		Promise.all(s),
		Promise.all(c)
	]).then(function(t) {
		let n = t[0], o = t[1], s = t[2];
		return r && (e.morphAttributes.position = n), i && (e.morphAttributes.normal = o), a && (e.morphAttributes.color = s), e.morphTargetsRelative = !0, e;
	});
}
function qr(e, t) {
	if (e.updateMorphTargets(), t.weights !== void 0) for (let n = 0, r = t.weights.length; n < r; n++) e.morphTargetInfluences[n] = t.weights[n];
	if (t.extras && Array.isArray(t.extras.targetNames)) {
		let n = t.extras.targetNames;
		if (e.morphTargetInfluences.length === n.length) {
			e.morphTargetDictionary = {};
			for (let t = 0, r = n.length; t < r; t++) e.morphTargetDictionary[n[t]] = t;
		} else console.warn("THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.");
	}
}
function Jr(e) {
	let t, n = e.extensions && e.extensions[q.KHR_DRACO_MESH_COMPRESSION];
	if (t = n ? "draco:" + n.bufferView + ":" + n.indices + ":" + Yr(n.attributes) : e.indices + ":" + Yr(e.attributes) + ":" + e.mode, e.targets !== void 0) for (let n = 0, r = e.targets.length; n < r; n++) t += ":" + Yr(e.targets[n]);
	return t;
}
function Yr(e) {
	let t = "", n = Object.keys(e).sort();
	for (let r = 0, i = n.length; r < i; r++) t += n[r] + ":" + e[n[r]] + ";";
	return t;
}
function Xr(e) {
	switch (e) {
		case Int8Array: return 1 / 127;
		case Uint8Array: return 1 / 255;
		case Int16Array: return 1 / 32767;
		case Uint16Array: return 1 / 65535;
		default: throw Error("THREE.GLTFLoader: Unsupported normalized accessor component type.");
	}
}
function Zr(e) {
	return e.search(/\.jpe?g($|\?)/i) > 0 || e.search(/^data\:image\/jpeg/) === 0 ? "image/jpeg" : e.search(/\.webp($|\?)/i) > 0 || e.search(/^data\:image\/webp/) === 0 ? "image/webp" : e.search(/\.ktx2($|\?)/i) > 0 || e.search(/^data\:image\/ktx2/) === 0 ? "image/ktx2" : "image/png";
}
var Qr = new me(), $r = class {
	constructor(e = {}, t = {}) {
		this.json = e, this.extensions = {}, this.plugins = {}, this.options = t, this.cache = new ir(), this.associations = /* @__PURE__ */ new Map(), this.primitiveCache = {}, this.nodeCache = {}, this.meshCache = {
			refs: {},
			uses: {}
		}, this.cameraCache = {
			refs: {},
			uses: {}
		}, this.lightCache = {
			refs: {},
			uses: {}
		}, this.sourceCache = {}, this.textureCache = {}, this.nodeNamesUsed = {};
		let n = !1, r = -1, i = !1, a = -1;
		if (typeof navigator < "u" && navigator.userAgent !== void 0) {
			let e = navigator.userAgent;
			n = /^((?!chrome|android).)*safari/i.test(e) === !0;
			let t = e.match(/Version\/(\d+)/);
			r = n && t ? parseInt(t[1], 10) : -1, i = e.indexOf("Firefox") > -1, a = i ? e.match(/Firefox\/([0-9]+)\./)[1] : -1;
		}
		typeof createImageBitmap > "u" || n && r < 17 || i && a < 98 ? (this.textureLoader = new tt(this.options.manager), this.textureLoader.setPriority(this.options.priority), this.textureLoader.setCache(this.options.cache)) : (this.textureLoader = new w(this.options.manager), this.textureLoader.setPriority(this.options.priority), this.textureLoader.setCache(this.options.cache)), this.textureLoader.setCrossOrigin(this.options.crossOrigin), this.textureLoader.setWithCredentials(this.options.withCredentials), this.textureLoader.setRequestHeader(this.options.requestHeader), this.fileLoader = new v(this.options.manager), this.fileLoader.setPriority(this.options.priority), this.fileLoader.setCache(this.options.cache), this.fileLoader.setResponseType("arraybuffer"), (this.options.withCredentials || this.options.crossOrigin === "use-credentials") && this.fileLoader.setWithCredentials(!0);
	}
	setExtensions(e) {
		this.extensions = e;
	}
	setPlugins(e) {
		this.plugins = e;
	}
	parse(e, t) {
		let n = this, r = this.json, i = this.extensions;
		this.cache.removeAll(), this.nodeCache = {}, this._invokeAll(function(e) {
			return e._markDefs && e._markDefs();
		}), Promise.all(this._invokeAll(function(e) {
			return e.beforeRoot && e.beforeRoot();
		})).then(function() {
			return Promise.all([
				n.getDependencies("scene"),
				n.getDependencies("animation"),
				n.getDependencies("camera")
			]);
		}).then(function(t) {
			let a = {
				scene: t[0][r.scene || 0],
				scenes: t[0],
				animations: t[1],
				cameras: t[2],
				asset: r.asset,
				parser: n,
				userData: {}
			};
			return Wr(i, a, r), Gr(a, r), Promise.all(n._invokeAll(function(e) {
				return e.afterRoot && e.afterRoot(a);
			})).then(function() {
				for (let e of a.scenes) e.updateMatrixWorld();
				e(a);
			});
		}).catch(t);
	}
	_markDefs() {
		let e = this.json.nodes || [], t = this.json.skins || [], n = this.json.meshes || [];
		for (let n = 0, r = t.length; n < r; n++) {
			let r = t[n].joints;
			for (let t = 0, n = r.length; t < n; t++) e[r[t]].isBone = !0;
		}
		for (let t = 0, r = e.length; t < r; t++) {
			let r = e[t];
			r.mesh !== void 0 && (this._addNodeRef(this.meshCache, r.mesh), r.skin !== void 0 && (n[r.mesh].isSkinnedMesh = !0)), r.camera !== void 0 && this._addNodeRef(this.cameraCache, r.camera);
		}
	}
	_addNodeRef(e, t) {
		t !== void 0 && (e.refs[t] === void 0 && (e.refs[t] = e.uses[t] = 0), e.refs[t]++);
	}
	_getNodeRef(e, t, n) {
		if (e.refs[t] <= 1) return n;
		let r = n.clone(), i = (e, t) => {
			let n = this.associations.get(e);
			n != null && this.associations.set(t, n);
			for (let [n, r] of e.children.entries()) i(r, t.children[n]);
		};
		return i(n, r), r.name += "_instance_" + e.uses[t]++, r;
	}
	_invokeOne(e) {
		let t = Object.values(this.plugins);
		t.push(this);
		for (let n = 0; n < t.length; n++) {
			let r = e(t[n]);
			if (r) return r;
		}
		return null;
	}
	_invokeAll(e) {
		let t = Object.values(this.plugins);
		t.unshift(this);
		let n = [];
		for (let r = 0; r < t.length; r++) {
			let i = e(t[r]);
			i && n.push(i);
		}
		return n;
	}
	getDependency(e, t) {
		let n = e + ":" + t, r = this.cache.get(n);
		if (!r) {
			switch (e) {
				case "scene":
					r = this.loadScene(t);
					break;
				case "node":
					r = this._invokeOne(function(e) {
						return e.loadNode && e.loadNode(t);
					});
					break;
				case "mesh":
					r = this._invokeOne(function(e) {
						return e.loadMesh && e.loadMesh(t);
					});
					break;
				case "accessor":
					r = this.loadAccessor(t);
					break;
				case "bufferView":
					r = this._invokeOne(function(e) {
						return e.loadBufferView && e.loadBufferView(t);
					});
					break;
				case "buffer":
					r = this.loadBuffer(t);
					break;
				case "material":
					r = this._invokeOne(function(e) {
						return e.loadMaterial && e.loadMaterial(t);
					});
					break;
				case "texture":
					r = this._invokeOne(function(e) {
						return e.loadTexture && e.loadTexture(t);
					});
					break;
				case "skin":
					r = this.loadSkin(t);
					break;
				case "animation":
					r = this._invokeOne(function(e) {
						return e.loadAnimation && e.loadAnimation(t);
					});
					break;
				case "camera":
					r = this.loadCamera(t);
					break;
				default: if (r = this._invokeOne(function(n) {
					return n != this && n.getDependency && n.getDependency(e, t);
				}), !r) throw Error("Unknown type: " + e);
			}
			this.cache.add(n, r);
		}
		return r;
	}
	getDependencies(e) {
		let t = this.cache.get(e);
		if (!t) {
			let n = this, r = this.json[e + (e === "mesh" ? "es" : "s")] || [];
			t = Promise.all(r.map(function(t, r) {
				return n.getDependency(e, r);
			})), this.cache.add(e, t);
		}
		return t;
	}
	loadBuffer(e) {
		let t = this.json.buffers[e], n = this.fileLoader;
		if (t.type && t.type !== "arraybuffer") throw Error("THREE.GLTFLoader: " + t.type + " buffer type is not supported.");
		if (t.uri === void 0 && e === 0) return Promise.resolve(this.extensions[q.KHR_BINARY_GLTF].body);
		let r = this.options;
		return new Promise(function(e, i) {
			n.load(le.resolveURL(t.uri, r.path), e, void 0, function() {
				i(/* @__PURE__ */ Error("THREE.GLTFLoader: Failed to load buffer \"" + t.uri + "\"."));
			});
		});
	}
	loadBufferView(e) {
		let t = this.json.bufferViews[e];
		return this.getDependency("buffer", t.buffer).then(function(e) {
			let n = t.byteLength || 0, r = t.byteOffset || 0;
			return e.slice(r, r + n);
		});
	}
	loadAccessor(e) {
		let t = this, n = this.json, r = this.json.accessors[e];
		if (r.bufferView === void 0 && r.sparse === void 0) {
			let e = Rr[r.type], t = Fr[r.componentType], n = r.normalized === !0, a = new t(r.count * e);
			return Promise.resolve(new i(a, e, n));
		}
		let a = [];
		return r.bufferView === void 0 ? a.push(null) : a.push(this.getDependency("bufferView", r.bufferView)), r.sparse !== void 0 && (a.push(this.getDependency("bufferView", r.sparse.indices.bufferView)), a.push(this.getDependency("bufferView", r.sparse.values.bufferView))), Promise.all(a).then(function(e) {
			let a = e[0], o = Rr[r.type], s = Fr[r.componentType], c = s.BYTES_PER_ELEMENT, l = c * o, u = r.byteOffset || 0, d = r.bufferView === void 0 ? void 0 : n.bufferViews[r.bufferView].byteStride, f = r.normalized === !0, p, m;
			if (d && d !== l) {
				let e = Math.floor(u / d), n = "InterleavedBuffer:" + r.bufferView + ":" + r.componentType + ":" + e + ":" + r.count, i = t.cache.get(n);
				i || (p = new s(a, e * d, r.count * d / c), i = new O(p, d / c), t.cache.add(n, i)), m = new k(i, o, u % d / c, f);
			} else p = a === null ? new s(r.count * o) : new s(a, u, r.count * o), m = new i(p, o, f);
			if (r.sparse !== void 0) {
				let t = Rr.SCALAR, n = Fr[r.sparse.indices.componentType], c = r.sparse.indices.byteOffset || 0, l = r.sparse.values.byteOffset || 0, u = new n(e[1], c, r.sparse.count * t), d = new s(e[2], l, r.sparse.count * o);
				a !== null && (m = new i(m.array.slice(), m.itemSize, m.normalized)), m.normalized = !1;
				for (let e = 0, t = u.length; e < t; e++) {
					let t = u[e];
					if (m.setX(t, d[e * o]), o >= 2 && m.setY(t, d[e * o + 1]), o >= 3 && m.setZ(t, d[e * o + 2]), o >= 4 && m.setW(t, d[e * o + 3]), o >= 5) throw Error("THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.");
				}
				m.normalized = f;
			}
			return m;
		});
	}
	loadTexture(e) {
		let t = this.json, n = this.options, r = t.textures[e].source, i = t.images[r], a = this.textureLoader;
		if (i.uri) {
			let e = n.manager.getHandler(i.uri);
			e !== null && (a = e);
		}
		return this.loadTextureImage(e, r, a);
	}
	loadTextureImage(e, t, n) {
		let r = this, i = this.json, a = i.textures[e], o = i.images[t], s = (o.uri || o.bufferView) + ":" + a.sampler;
		if (this.textureCache[s]) return this.textureCache[s];
		let c = this.loadImageSource(t, n).then(function(t) {
			t.flipY = !1, t.name = a.name || o.name || "", t.name === "" && typeof o.uri == "string" && o.uri.startsWith("data:image/") === !1 && (t.name = o.uri);
			let n = (i.samplers || {})[a.sampler] || {};
			return t.magFilter = Ir[n.magFilter] || M, t.minFilter = Ir[n.minFilter] || ae, t.wrapS = Lr[n.wrapS] || Ve, t.wrapT = Lr[n.wrapT] || Ve, t.generateMipmaps = !t.isCompressedTexture && t.minFilter !== ye && t.minFilter !== M, r.associations.set(t, { textures: e }), t;
		}).catch(function() {
			return null;
		});
		return this.textureCache[s] = c, c;
	}
	loadImageSource(e, t) {
		let n = this, r = this.json, i = this.options;
		if (this.sourceCache[e] !== void 0) return this.sourceCache[e].then((e) => e.clone());
		let a = r.images[e], o = self.URL || self.webkitURL, s = a.uri || "", c = !1, l;
		if (t.isKTX2Loader === !0 && a.bufferView !== void 0) l = n.getDependency("bufferView", a.bufferView).then(function(e) {
			return new Promise(function(n, r) {
				t.parse(e, n, r);
			});
		});
		else {
			if (a.bufferView !== void 0) s = n.getDependency("bufferView", a.bufferView).then(function(e) {
				c = !0;
				let t = new Blob([e], { type: a.mimeType });
				return s = o.createObjectURL(t), s;
			});
			else if (a.uri === void 0) throw Error("THREE.GLTFLoader: Image " + e + " is missing URI and bufferView");
			l = Promise.resolve(s).then(function(e) {
				return new Promise(function(n, r) {
					let a = n;
					t.isImageBitmapLoader === !0 && (a = function(e) {
						let t = new et(e);
						t.needsUpdate = !0, n(t);
					}), t.load(le.resolveURL(e, i.path), a, void 0, r);
				});
			});
		}
		let u = l.then(function(e) {
			return c === !0 && o.revokeObjectURL(s), Gr(e, a), e.userData.mimeType = a.mimeType || Zr(a.uri), e;
		}).catch(function(e) {
			throw console.error("THREE.GLTFLoader: Couldn't load texture", s), e;
		});
		return this.sourceCache[e] = u, u;
	}
	assignTexture(e, t, n, r) {
		let i = this;
		return this.getDependency("texture", n.index).then(function(a) {
			if (!a) return null;
			if (n.texCoord !== void 0 && n.texCoord > 0 && (a = a.clone(), a.channel = n.texCoord), i.extensions[q.KHR_TEXTURE_TRANSFORM]) {
				let e = n.extensions === void 0 ? void 0 : n.extensions[q.KHR_TEXTURE_TRANSFORM];
				if (e) {
					let t = i.associations.get(a);
					a = i.extensions[q.KHR_TEXTURE_TRANSFORM].extendTexture(a, e), i.associations.set(a, t);
				}
			}
			return r !== void 0 && (a.colorSpace = r), e[t] = a, a;
		});
	}
	assignFinalMaterial(e) {
		let t = e.geometry, n = e.material, r = t.attributes.tangent === void 0, i = t.attributes.color !== void 0, a = t.attributes.normal === void 0;
		if (e.isPoints) {
			let e = "PointsMaterial:" + n.uuid, t = this.cache.get(e);
			t || (t = new Ne(), de.prototype.copy.call(t, n), t.color.copy(n.color), t.map = n.map, t.sizeAttenuation = !1, this.cache.add(e, t)), n = t;
		} else if (e.isLine) {
			let e = "LineBasicMaterial:" + n.uuid, t = this.cache.get(e);
			t || (t = new ne(), de.prototype.copy.call(t, n), t.color.copy(n.color), t.map = n.map, this.cache.add(e, t)), n = t;
		}
		if (r || i || a) {
			let e = "ClonedMaterial:" + n.uuid + ":";
			r && (e += "derivative-tangents:"), i && (e += "vertex-colors:"), a && (e += "flat-shading:");
			let t = this.cache.get(e);
			t || (t = n.clone(), i && (t.vertexColors = !0), a && (t.flatShading = !0), r && (t.normalScale && (t.normalScale.y *= -1), t.clearcoatNormalScale && (t.clearcoatNormalScale.y *= -1)), this.cache.add(e, t), this.associations.set(t, this.associations.get(n))), n = t;
		}
		e.material = n;
	}
	getMaterialType() {
		return P;
	}
	loadMaterial(e) {
		let t = this, n = this.json, r = this.extensions, i = n.materials[e], a, o = {}, s = i.extensions || {}, c = [];
		if (s[q.KHR_MATERIALS_UNLIT]) {
			let e = r[q.KHR_MATERIALS_UNLIT];
			a = e.getMaterialType(), c.push(e.extendParams(o, i, t));
		} else {
			let n = i.pbrMetallicRoughness || {};
			if (o.color = new l(1, 1, 1), o.opacity = 1, Array.isArray(n.baseColorFactor)) {
				let e = n.baseColorFactor;
				o.color.setRGB(e[0], e[1], e[2], se), o.opacity = e[3];
			}
			n.baseColorTexture !== void 0 && c.push(t.assignTexture(o, "map", n.baseColorTexture, He)), o.metalness = n.metallicFactor === void 0 ? 1 : n.metallicFactor, o.roughness = n.roughnessFactor === void 0 ? 1 : n.roughnessFactor, n.metallicRoughnessTexture !== void 0 && (c.push(t.assignTexture(o, "metalnessMap", n.metallicRoughnessTexture)), c.push(t.assignTexture(o, "roughnessMap", n.metallicRoughnessTexture))), a = this._invokeOne(function(t) {
				return t.getMaterialType && t.getMaterialType(e);
			}), c.push(Promise.all(this._invokeAll(function(t) {
				return t.extendMaterialParams && t.extendMaterialParams(e, o);
			})));
		}
		i.doubleSided === !0 && (o.side = m);
		let u = i.alphaMode || Hr.OPAQUE;
		if (u === Hr.BLEND ? (o.transparent = !0, o.depthWrite = !1) : (o.transparent = !1, u === Hr.MASK && (o.alphaTest = i.alphaCutoff === void 0 ? .5 : i.alphaCutoff)), i.normalTexture !== void 0 && a !== he && (c.push(t.assignTexture(o, "normalMap", i.normalTexture)), o.normalScale = new ot(1, 1), i.normalTexture.scale !== void 0)) {
			let e = i.normalTexture.scale;
			o.normalScale.set(e, e);
		}
		if (i.occlusionTexture !== void 0 && a !== he && (c.push(t.assignTexture(o, "aoMap", i.occlusionTexture)), i.occlusionTexture.strength !== void 0 && (o.aoMapIntensity = i.occlusionTexture.strength)), i.emissiveFactor !== void 0 && a !== he) {
			let e = i.emissiveFactor;
			o.emissive = new l().setRGB(e[0], e[1], e[2], se);
		}
		return i.emissiveTexture !== void 0 && a !== he && c.push(t.assignTexture(o, "emissiveMap", i.emissiveTexture, He)), Promise.all(c).then(function() {
			let n = new a(o);
			return i.name && (n.name = i.name), Gr(n, i), t.associations.set(n, { materials: e }), i.extensions && Wr(r, n, i), n;
		});
	}
	createUniqueName(e) {
		let t = Pe.sanitizeNodeName(e || "");
		return t in this.nodeNamesUsed ? t + "_" + ++this.nodeNamesUsed[t] : (this.nodeNamesUsed[t] = 0, t);
	}
	loadGeometries(e) {
		let t = this, n = this.extensions, r = this.primitiveCache;
		function i(e) {
			return n[q.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(e, t).then(function(n) {
				return ti(n, e, t);
			});
		}
		let o = [];
		for (let n = 0, s = e.length; n < s; n++) {
			let s = e[n], c = Jr(s), l = r[c];
			if (l) o.push(l.promise);
			else {
				let e;
				e = s.extensions && s.extensions[q.KHR_DRACO_MESH_COMPRESSION] ? i(s) : ti(new a(), s, t), s.mode === Pr.TRIANGLE_STRIP ? e = e.then((e) => er(e, it)) : s.mode === Pr.TRIANGLE_FAN && (e = e.then((e) => er(e, rt))), r[c] = {
					primitive: s,
					promise: e
				}, o.push(e);
			}
		}
		return Promise.all(o);
	}
	loadMesh(e) {
		let t = this, n = this.json, r = this.extensions, i = n.meshes[e], a = i.primitives, o = [];
		for (let e = 0, t = a.length; e < t; e++) {
			let t = a[e].material === void 0 ? Ur(this.cache) : this.getDependency("material", a[e].material);
			o.push(t);
		}
		return o.push(t.loadGeometries(a)), Promise.all(o).then(async function(n) {
			let o = n.slice(0, n.length - 1), s = n[n.length - 1], c = [];
			for (let n = 0, l = s.length; n < l; n++) {
				let l = s[n], u = a[n], d, f = o[n];
				if (u.mode === Pr.TRIANGLES || u.mode === Pr.TRIANGLE_STRIP || u.mode === Pr.TRIANGLE_FAN || u.mode === void 0) {
					let e = i.isSkinnedMesh === !0, t = l.hasAttribute("skinIndex") && l.hasAttribute("skinWeight");
					e && t === !1 && console.warn("THREE.GLTFLoader: Missing skinIndex or skinWeight attributes. Skinning disabled."), d = e && t ? new Je(l, f) : new N(l, f), d.isSkinnedMesh === !0 && d.normalizeSkinWeights();
				} else if (u.mode === Pr.LINES) d = new ie(l, f);
				else if (u.mode === Pr.LINE_STRIP) d = new te(l, f);
				else if (u.mode === Pr.LINE_LOOP) d = new re(l, f);
				else if (u.mode === Pr.POINTS) d = new Me(l, f);
				else throw Error("THREE.GLTFLoader: Primitive mode unsupported: " + u.mode);
				Object.keys(d.geometry.morphAttributes).length > 0 && qr(d, i), d.name = t.createUniqueName(i.name || "mesh_" + e), Gr(d, i), u.extensions && Wr(r, d, u), t.assignFinalMaterial(d), c.push(d);
			}
			for (let n = 0, r = c.length; n < r; n++) t.associations.set(c[n], {
				meshes: e,
				primitives: n
			});
			if (c.length === 1) return i.extensions && Wr(r, c[0], i), c[0];
			let l = new x();
			i.extensions && Wr(r, l, i), t.associations.set(l, { meshes: e });
			for (let e = 0, t = c.length; e < t; e++) l.add(c[e]);
			return l;
		});
	}
	loadCamera(e) {
		let t, n = this.json.cameras[e], r = n[n.type];
		if (!r) console.warn("THREE.GLTFLoader: Missing camera parameters.");
		else return n.type === "perspective" ? t = new Oe(fe.radToDeg(r.yfov), r.aspectRatio || 1, r.znear || 1, r.zfar || 2e6) : n.type === "orthographic" && (t = new Ee(-r.xmag, r.xmag, r.ymag, -r.ymag, r.znear, r.zfar)), n.name && (t.name = this.createUniqueName(n.name)), Gr(t, n), Promise.resolve(t);
	}
	loadSkin(e) {
		let t = this.json.skins[e], n = [];
		for (let e = 0, r = t.joints.length; e < r; e++) n.push(this._loadNodeShallow(t.joints[e]));
		return t.inverseBindMatrices === void 0 ? n.push(null) : n.push(this.getDependency("accessor", t.inverseBindMatrices)), Promise.all(n).then(function(e) {
			let n = e.pop(), r = e, i = [], a = [];
			for (let e = 0, o = r.length; e < o; e++) {
				let o = r[e];
				if (o) {
					i.push(o);
					let t = new me();
					n !== null && t.fromArray(n.array, e * 16), a.push(t);
				} else console.warn("THREE.GLTFLoader: Joint \"%s\" could not be found.", t.joints[e]);
			}
			return new qe(i, a);
		});
	}
	loadAnimation(t) {
		let n = this.json, r = this, i = n.animations[t], a = i.name ? i.name : "animation_" + t, o = [], s = [], c = [], l = [], u = [];
		for (let e = 0, t = i.channels.length; e < t; e++) {
			let t = i.channels[e], n = i.samplers[t.sampler], r = t.target, a = r.node, d = i.parameters === void 0 ? n.input : i.parameters[n.input], f = i.parameters === void 0 ? n.output : i.parameters[n.output];
			r.node !== void 0 && (o.push(this.getDependency("node", a)), s.push(this.getDependency("accessor", d)), c.push(this.getDependency("accessor", f)), l.push(n), u.push(r));
		}
		return Promise.all([
			Promise.all(o),
			Promise.all(s),
			Promise.all(c),
			Promise.all(l),
			Promise.all(u)
		]).then(function(t) {
			let n = t[0], o = t[1], s = t[2], c = t[3], l = t[4], u = [];
			for (let e = 0, t = n.length; e < t; e++) {
				let t = n[e], i = o[e], a = s[e], d = c[e], f = l[e];
				if (t === void 0) continue;
				t.updateMatrix && t.updateMatrix();
				let p = r._createAnimationTracks(t, i, a, d, f);
				if (p) for (let e = 0; e < p.length; e++) u.push(p[e]);
			}
			let d = new e(a, void 0, u);
			return Gr(d, i), d;
		});
	}
	createNodeMesh(e) {
		let t = this.json, n = this, r = t.nodes[e];
		return r.mesh === void 0 ? null : n.getDependency("mesh", r.mesh).then(function(e) {
			let t = n._getNodeRef(n.meshCache, r.mesh, e);
			return r.weights !== void 0 && t.traverse(function(e) {
				if (e.isMesh) for (let t = 0, n = r.weights.length; t < n; t++) e.morphTargetInfluences[t] = r.weights[t];
			}), t;
		});
	}
	loadNode(e) {
		let t = this.json, n = this, r = t.nodes[e], i = n._loadNodeShallow(e), a = [], o = r.children || [];
		for (let e = 0, t = o.length; e < t; e++) a.push(n.getDependency("node", o[e]));
		let s = r.skin === void 0 ? Promise.resolve(null) : n.getDependency("skin", r.skin);
		return Promise.all([
			i,
			Promise.all(a),
			s
		]).then(function(e) {
			let t = e[0], n = e[1], r = e[2];
			r !== null && t.traverse(function(e) {
				e.isSkinnedMesh && e.bind(r, Qr);
			});
			for (let e = 0, r = n.length; e < r; e++) t.add(n[e]);
			if (t.userData.pivot !== void 0 && n.length > 0) {
				let e = t.userData.pivot, r = n[0];
				t.pivot = new F().fromArray(e), t.position.x -= e[0], t.position.y -= e[1], t.position.z -= e[2], r.position.set(0, 0, 0), delete t.userData.pivot;
			}
			return t;
		});
	}
	_loadNodeShallow(e) {
		let n = this.json, r = this.extensions, i = this;
		if (this.nodeCache[e] !== void 0) return this.nodeCache[e];
		let a = n.nodes[e], o = a.name ? i.createUniqueName(a.name) : "", s = [], c = i._invokeOne(function(t) {
			return t.createNodeMesh && t.createNodeMesh(e);
		});
		return c && s.push(c), a.camera !== void 0 && s.push(i.getDependency("camera", a.camera).then(function(e) {
			return i._getNodeRef(i.cameraCache, a.camera, e);
		})), i._invokeAll(function(t) {
			return t.createNodeAttachment && t.createNodeAttachment(e);
		}).forEach(function(e) {
			s.push(e);
		}), this.nodeCache[e] = Promise.all(s).then(function(n) {
			let s;
			if (s = a.isBone === !0 ? new t() : n.length > 1 ? new x() : n.length === 1 ? n[0] : new Te(), s !== n[0]) for (let e = 0, t = n.length; e < t; e++) s.add(n[e]);
			if (a.name && (s.userData.name = a.name, s.name = o), Gr(s, a), a.extensions && Wr(r, s, a), a.matrix !== void 0) {
				let e = new me();
				e.fromArray(a.matrix), s.applyMatrix4(e);
			} else a.translation !== void 0 && s.position.fromArray(a.translation), a.rotation !== void 0 && s.quaternion.fromArray(a.rotation), a.scale !== void 0 && s.scale.fromArray(a.scale);
			if (!i.associations.has(s)) i.associations.set(s, {});
			else if (a.mesh !== void 0 && i.meshCache.refs[a.mesh] > 1) {
				let e = i.associations.get(s);
				i.associations.set(s, { ...e });
			}
			return i.associations.get(s).nodes = e, s;
		}), this.nodeCache[e];
	}
	loadScene(e) {
		let t = this.extensions, n = this.json.scenes[e], r = this, i = new x();
		n.name && (i.name = r.createUniqueName(n.name)), Gr(i, n), n.extensions && Wr(t, i, n);
		let a = n.nodes || [], o = [];
		for (let e = 0, t = a.length; e < t; e++) o.push(r.getDependency("node", a[e]));
		return Promise.all(o).then(function(e) {
			for (let t = 0, n = e.length; t < n; t++) {
				let n = e[t];
				n.parent === null ? i.add(n) : i.add(tr(n));
			}
			return r.associations = ((e) => {
				let t = /* @__PURE__ */ new Map();
				for (let [e, n] of r.associations) (e instanceof de || e instanceof et) && t.set(e, n);
				return e.traverse((e) => {
					let n = r.associations.get(e);
					n != null && t.set(e, n);
				}), t;
			})(i), i;
		});
	}
	_createAnimationTracks(e, t, n, r, i) {
		let a = [], o = e.name ? e.name : e.uuid, s = [];
		function c(e) {
			e.morphTargetInfluences && s.push(e.name ? e.name : e.uuid);
		}
		Br[i.path] === Br.weights ? (c(e), e.isGroup && e.children.forEach(c)) : s.push(o);
		let l;
		switch (Br[i.path]) {
			case Br.weights:
				l = we;
				break;
			case Br.rotation:
				l = Ie;
				break;
			case Br.translation:
			case Br.scale:
				l = ct;
				break;
			default: l = n.itemSize === 1 ? we : ct;
		}
		let u = r.interpolation === void 0 ? j : Vr[r.interpolation], d = this._getArrayFromAccessor(n);
		for (let e = 0, n = s.length; e < n; e++) {
			let n = new l(s[e] + "." + Br[i.path], t.array, d, u);
			r.interpolation === "CUBICSPLINE" && this._createCubicSplineTrackInterpolant(n), a.push(n);
		}
		return a;
	}
	_getArrayFromAccessor(e) {
		let t = e.array;
		if (e.normalized) {
			let e = Xr(t.constructor), n = new Float32Array(t.length);
			for (let r = 0, i = t.length; r < i; r++) n[r] = t[r] * e;
			t = n;
		}
		return t;
	}
	_createCubicSplineTrackInterpolant(e) {
		e.createInterpolant = function(e) {
			return new (this instanceof Ie ? Nr : jr)(this.times, this.values, this.getValueSize() / 3, e);
		}, e.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline = !0;
	}
};
function ei(e, t, r) {
	let i = t.attributes, a = new n();
	if (i.POSITION !== void 0) {
		let e = r.json.accessors[i.POSITION], t = e.min, n = e.max;
		if (t !== void 0 && n !== void 0) {
			if (a.set(new F(t[0], t[1], t[2]), new F(n[0], n[1], n[2])), e.normalized) {
				let t = Xr(Fr[e.componentType]);
				a.min.multiplyScalar(t), a.max.multiplyScalar(t);
			}
		} else {
			console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.");
			return;
		}
	} else return;
	let o = t.targets;
	if (o !== void 0) {
		let e = new F(), t = new F();
		for (let n = 0, i = o.length; n < i; n++) {
			let i = o[n];
			if (i.POSITION !== void 0) {
				let n = r.json.accessors[i.POSITION], a = n.min, o = n.max;
				if (a !== void 0 && o !== void 0) {
					if (t.setX(Math.max(Math.abs(a[0]), Math.abs(o[0]))), t.setY(Math.max(Math.abs(a[1]), Math.abs(o[1]))), t.setZ(Math.max(Math.abs(a[2]), Math.abs(o[2]))), n.normalized) {
						let e = Xr(Fr[n.componentType]);
						t.multiplyScalar(e);
					}
					e.max(t);
				} else console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.");
			}
		}
		a.expandByVector(e);
	}
	e.boundingBox = a;
	let s = new Ye();
	a.getCenter(s.center), s.radius = a.min.distanceTo(a.max) / 2, e.boundingSphere = s;
}
function ti(e, t, n) {
	let r = t.attributes, i = [];
	function a(t, r) {
		return n.getDependency("accessor", t).then(function(t) {
			e.setAttribute(r, t);
		});
	}
	for (let t in r) {
		let n = zr[t] || t.toLowerCase();
		n in e.attributes || i.push(a(r[t], n));
	}
	if (t.indices !== void 0 && !e.index) {
		let r = n.getDependency("accessor", t.indices).then(function(t) {
			e.setIndex(t);
		});
		i.push(r);
	}
	return u.workingColorSpace !== se && "COLOR_0" in r && console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${u.workingColorSpace}" not supported.`), Gr(e, t), ei(e, t, n), Promise.all(i).then(function() {
		return t.targets === void 0 ? e : Kr(e, t.targets, n);
	});
}
// src/scene/figures/manifest.ts
var ni = "./";
function ri(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function ii(e, t, n) {
	let r = e[t];
	if (typeof r != "number" || !Number.isFinite(r)) throw Error(`figures.json: ${n}.${t} is not a number`);
	return r;
}
function ai(e, t, n) {
	let r = e[t];
	if (typeof r != "string") throw Error(`figures.json: ${n}.${t} is not text`);
	return r;
}
function oi(e, t, n) {
	let r = e[t];
	if (!ri(r)) throw Error(`figures.json: ${n}.${t} is missing`);
	return r;
}
function si(e, t, n) {
	let r = e[t];
	if (!Array.isArray(r) || r.length !== 2 || typeof r[0] != "number" || typeof r[1] != "number") throw Error(`figures.json: ${n}.${t} is not a [height, fore-aft] pair`);
	return [r[0], r[1]];
}
function ci(e, t, n) {
	let r = e[t];
	if (!Array.isArray(r) || r.length === 0) throw Error(`figures.json: ${t} is empty`);
	return r.map((e) => {
		if (typeof e != "number" || !Number.isInteger(e) || e < 0 || e >= n) throw Error(`figures.json: ${t} points outside the variants`);
		return e;
	});
}
function li(e, t) {
	let n = `variants[${t}]`;
	if (!ri(e)) throw Error(`figures.json: ${n} is not an object`);
	let r = ai(e, "kind", n);
	if (r !== "shopper" && r !== "staff") throw Error(`figures.json: ${n}.kind is ${r}`);
	let i = ai(e, "headwear", n);
	if (i !== "none" && i !== "scarf" && i !== "hat") throw Error(`figures.json: ${n}.headwear is ${i}`);
	let a = oi(e, "pivots", n), o = oi(e, "gait", n), s = oi(e, "arm", n);
	return {
		index: t,
		mesh: ai(e, "mesh", n),
		name: ai(e, "name", n),
		kind: r,
		height: ii(e, "height", n),
		triangles: ii(e, "triangles", n),
		headwear: i,
		matchingSet: e.matchingSet === !0,
		pivots: {
			hip: si(a, "hip", n),
			knee: si(a, "knee", n),
			ankle: si(a, "ankle", n),
			shoulder: si(a, "shoulder", n),
			elbow: si(a, "elbow", n),
			hand: si(a, "hand", n),
			neck: si(a, "neck", n)
		},
		gait: {
			halfStep: ii(o, "halfStep", n),
			kneeFlex: ii(o, "kneeFlex", n),
			armSwing: ii(o, "armSwing", n),
			legLength: ii(o, "legLength", n),
			bagSide: ii(o, "bagSide", n),
			bagX: ii(o, "bagX", n)
		},
		shoulderWidth: ii(e, "shoulderWidth", n),
		arm: {
			shoulderX: ii(s, "shoulderX", n),
			elbowX: ii(s, "elbowX", n)
		}
	};
}
function ui(e) {
	if (!ri(e) || !Array.isArray(e.variants)) throw Error("figures.json: no variants");
	let t = e.variants.map(li);
	return {
		variants: t,
		shoppers: ci(e, "shoppers", t.length),
		staff: ci(e, "staff", t.length)
	};
}
var di = `${ni}models/`;
async function fi() {
	let [e, t] = await Promise.all([fetch(`${di}figures.json`), new rr().loadAsync(`${di}figures.glb`)]);
	if (!e.ok) throw Error(`figures.json: HTTP ${e.status}`);
	let n = ui(await e.json()), r = /* @__PURE__ */ new Map();
	return t.scene.traverse((e) => {
		e instanceof N && r.set(e.name, e.geometry);
	}), {
		manifest: n,
		geometries: n.variants.map((e) => {
			let t = r.get(e.mesh);
			if (!t) throw Error(`figures.glb: mesh ${e.mesh} is missing`);
			if (!t.getAttribute("_fig")) throw Error(`figures.glb: mesh ${e.mesh} has no _fig attribute`);
			return t;
		})
	};
}
var pi = null;
function mi(e) {
	return e !== void 0 && pi === null && (di = e), pi ??= fi().catch((e) => {
		throw pi = null, e;
	}), pi;
}
// src/scene/figures/crowd.ts
var hi = 1.4, gi = 1.1, _i = .4, vi = .36, yi = .4, bi = .13, xi = 8, Si = .07, Ci = 1.5, wi = .04, Ti = 1.7, Ei = Math.PI * 2, Di = null, Oi = typeof window < "u" && typeof window.matchMedia == "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
function ki() {
	Vn(!(Di ?? Oi?.matches ?? !1));
}
Oi?.addEventListener("change", ki), ki();
function Ai(e) {
	return Math.min(1, Math.max(yi, _i + vi * e));
}
function ji(e, t) {
	let n = Math.sin(e % 9973 * 127.1 + t * 311.7 + 1.3) * 43758.5453;
	return n - Math.floor(n);
}
var Mi = /* @__PURE__ */ new Map();
function Ni(e, t) {
	let n = `${e.index}:${t}`, r = Mi.get(n);
	return r || (r = {
		lit: Xn(e, {
			ghost: t === "ghost",
			fading: t === "fading"
		}),
		depth: Zn(e)
	}, Mi.set(n, r)), r;
}
var Pi = .995, Fi = 32, Ii = class {
	object = new x();
	capacity;
	whenReady;
	ready = !1;
	ghost;
	castShadow;
	renderOrder;
	shadows;
	batches = [];
	shopperBatches = [];
	staffBatches = [];
	frame = 1;
	lastX;
	lastZ;
	lastWalked;
	cycle;
	seen;
	constructor(e, t) {
		this.capacity = e, this.ghost = t.look === "ghost", this.castShadow = t.castShadow ?? !this.ghost, this.renderOrder = t.renderOrder ?? 0, this.shadows = t.contactShadow ?? !this.ghost ? new hn(e, t.shadowRenderOrder ?? 9) : null, this.lastX = new Float32Array(e), this.lastZ = new Float32Array(e), this.lastWalked = new Float32Array(e), this.cycle = new Float32Array(e), this.seen = new Uint32Array(e), this.shadows && this.object.add(this.shadows.mesh), this.whenReady = mi().then((e) => this.build(e)), this.whenReady.catch(() => void 0);
	}
	part(e, t, n, r) {
		let i = e.clone(), a = new T(new Float32Array(r * 4), 4), o = new T(new Float32Array(r * 4), 4), s = new T(new Float32Array(r * 4), 4), c = new T(new Float32Array(r).fill(1), 1);
		for (let e of [
			a,
			o,
			s,
			c
		]) e.setUsage(h);
		i.setAttribute("aGait", a), i.setAttribute("aLook", o), i.setAttribute("aState", s), i.setAttribute("aFade", c);
		let l = Ni(t, n), u = new D(i, l.lit, r);
		return u.customDepthMaterial = l.depth, u.instanceMatrix.setUsage(h), u.count = 0, u.castShadow = this.castShadow, u.receiveShadow = !this.ghost, u.frustumCulled = !1, u.renderOrder = this.renderOrder, u.name = n === "fading" ? `${t.mesh}-fading` : t.mesh, this.object.add(u), {
			mesh: u,
			gait: a,
			look: o,
			state: s,
			fade: c,
			count: 0
		};
	}
	build(e) {
		let { capacity: t } = this;
		this.batches = e.manifest.variants.map((n, r) => ({
			variant: n,
			solid: this.part(e.geometries[r], n, this.ghost ? "ghost" : "solid", t),
			fading: this.ghost ? null : this.part(e.geometries[r], n, "fading", Math.min(t, Fi)),
			cycleM: n.gait.halfStep * 4
		})), this.shopperBatches = e.manifest.shoppers.map((e) => this.batches[e]), this.staffBatches = e.manifest.staff.map((e) => this.batches[e]), this.ready = !0;
	}
	begin() {
		for (let e of this.batches) e.solid.count = 0, e.fading && (e.fading.count = 0);
		this.shadows?.begin();
	}
	write(e, t) {
		if (!this.ready || e < 0 || e >= this.capacity) return;
		let n = t.staff ? this.staffBatches : this.shopperBatches, r = t.person === void 0 ? e : Math.abs(Math.trunc(t.person)), i = (t.variant % n.length + n.length) % n.length;
		if (t.person !== void 0 && !t.staff && n.length > xi) {
			let e = Math.floor(ji(r, 8) * n.length);
			i = e < xi ? (t.variant % xi + xi) % xi : e;
		}
		let a = n[i], o = Math.min(1, Math.max(0, t.fade ?? 1)), s = a.fading, c = o < Pi && s && s.count < s.mesh.instanceMatrix.count ? s : a.solid;
		if (c.count >= c.mesh.instanceMatrix.count) return;
		let l = c.count++, { variant: u } = a, d = t.scale ?? 1, f = d * (1 + (ji(r, 1) - .5) * 2 * wi), p = f * (1 + (ji(r, 6) - .5) * 2 * Si), m = c.mesh.instanceMatrix.array, h = l * 16, g = Math.cos(t.heading) * p, _ = Math.sin(t.heading) * p;
		m[h] = g, m[h + 1] = 0, m[h + 2] = -_, m[h + 3] = 0, m[h + 4] = 0, m[h + 5] = f, m[h + 6] = 0, m[h + 7] = 0, m[h + 8] = _, m[h + 9] = 0, m[h + 10] = g, m[h + 11] = 0, m[h + 12] = t.x, m[h + 13] = 0, m[h + 14] = t.z, m[h + 15] = 1;
		let v = t.speed ?? gi, y = Ai(v) * (1 + (ji(r, 7) - .5) * 2 * bi), b = a.cycleM * y * Math.max(p, .05);
		if (this.seen[e] === this.frame - 1) {
			let n = t.walkedM === void 0 ? Math.hypot(t.x - this.lastX[e], t.z - this.lastZ[e]) : t.walkedM - this.lastWalked[e];
			n < 0 ? this.cycle[e] = ji(r, 2) : n < Ci && (this.cycle[e] = (this.cycle[e] + n / b) % 1);
		} else this.cycle[e] = ji(r, 2);
		let x = this.cycle[e];
		this.lastX[e] = t.x, this.lastZ[e] = t.z, this.lastWalked[e] = t.walkedM ?? 0, this.seen[e] = this.frame;
		let S = Math.min(1, Math.max(0, t.walk)), C = c.gait.array, w = l * 4;
		C[w] = x, C[w + 1] = S, C[w + 2] = Math.min(1.3, v / hi), C[w + 3] = ji(r, 3) * Ei;
		let T = Math.abs(Math.trunc(t.outfit ?? ji(r, 4) * 9973)), E = t.staff ? Pn : Dn[T % Dn.length], D = c.look.array;
		D[w] = E.top, D[w + 1] = u.matchingSet ? E.top : E.bottom, D[w + 2] = u.headwear === "scarf" && !t.staff ? Nn(T, E.top) : An(ji(r, 9)), D[w + 3] = Sn(ji(r, 5));
		let O = c.state.array;
		O[w] = typeof t.bag == "number" ? Math.min(1, Math.max(0, t.bag)) : +!!t.bag, O[w + 1] = t.emphasis ?? 0, O[w + 2] = y, O[w + 3] = Math.min(1, Math.max(-1, t.activity ?? 0)), c.fade.array[l] = o;
		let k = u.height / Ti;
		this.shadows?.add(t.x, t.z, t.heading, k * f, C[w], S, u.gait.halfStep * y / k, Math.min(1, d) * o);
	}
	commit(e) {
		if (this.ready) {
			Bn(e);
			for (let e of this.batches) Li(e.solid), e.fading && Li(e.fading);
			this.shadows?.end(), this.frame++;
		}
	}
	dispose() {
		for (let e of this.batches) for (let t of e.fading ? [e.solid, e.fading] : [e.solid]) t.mesh.geometry.dispose(), t.mesh.dispose();
		this.shadows?.dispose();
	}
};
function Li(e) {
	let t = e.count;
	if (e.mesh.count = t, e.mesh.visible = t > 0, t === 0) return;
	let n = e.mesh.instanceMatrix;
	n.clearUpdateRanges(), n.addUpdateRange(0, t * 16), n.needsUpdate = !0;
	for (let n of [
		e.gait,
		e.look,
		e.state
	]) n.clearUpdateRanges(), n.addUpdateRange(0, t * 4), n.needsUpdate = !0;
	e.fade.clearUpdateRanges(), e.fade.addUpdateRange(0, t), e.fade.needsUpdate = !0;
}
function Ri(e, t = {}) {
	if (!Number.isInteger(e) || e < 1) throw Error(`createFigureCrowd: capacity must be a positive integer, got ${e}`);
	return new Ii(e, t);
}
// src/scene/live/postShaders.ts
var zi = "\nin vec3 position;\nout vec2 vUv;\nvoid main() {\n  vUv = position.xy * 0.5 + 0.5;\n  gl_Position = vec4(position.xy, 0.0, 1.0);\n}\n", Bi = "\nprecision highp float;\nuniform sampler2D tColor;\nuniform vec2 uFullSize;\nuniform float uTilt;\nuniform float uFocus;\nuniform float uBand;\nin vec2 vUv;\nout vec4 outColor;\n\nconst int BLUR_TAPS = 14;\n\nvec3 neutralToneMap(vec3 colour) {\n  const float startCompression = 0.8 - 0.04;\n  const float desaturation = 0.15;\n  float x = min(colour.r, min(colour.g, colour.b));\n  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;\n  colour -= offset;\n  float peak = max(colour.r, max(colour.g, colour.b));\n  if (peak < startCompression) return colour;\n  float d = 1.0 - startCompression;\n  float newPeak = 1.0 - d * d / (peak + d - startCompression);\n  colour *= newPeak / peak;\n  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);\n  return mix(colour, vec3(newPeak), g);\n}\n\nvec3 displayTransfer(vec3 c) {\n  return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));\n}\n\nvoid main() {\n  float away = abs(vUv.y - uFocus);\n  float radius = smoothstep(uBand, uBand + 0.3, away) * uTilt * uFullSize.y * 0.0044;\n  vec3 colour = textureLod(tColor, vUv, 0.0).rgb;\n  if (radius >= 0.4) {\n    // A small disc of taps rather than a one-direction smear, so it reads as optics.\n    for (int i = 0; i < BLUR_TAPS; i++) {\n      float fi = float(i);\n      float angle = fi * 2.39996323;\n      vec2 uv = vUv + vec2(cos(angle), sin(angle)) * sqrt((fi + 0.5) / float(BLUR_TAPS)) * radius / uFullSize;\n      colour += textureLod(tColor, uv, 0.0).rgb;\n    }\n    colour /= float(BLUR_TAPS + 1);\n  }\n  colour = displayTransfer(clamp(neutralToneMap(max(colour, 0.0)), 0.0, 1.0));\n  // Half a code value of ordered noise: the long gradients of the table would otherwise band in 8 bits.\n  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));\n  outColor = vec4(colour + (noise - 0.5) / 255.0, 1.0);\n}\n", Vi = new ot(), Hi = class {
	scene;
	material;
	quad;
	quadCamera = new Ee(-1, 1, 1, -1, 0, 1);
	fullSize = new ot(1, 1);
	width = 0;
	height = 0;
	constructor(e) {
		this.scene = new lt(1, 1, {
			type: S,
			format: Le,
			samples: e.samples,
			stencilBuffer: !1
		}), this.scene.texture.minFilter = M, this.scene.texture.magFilter = M, this.scene.texture.generateMipmaps = !1, this.material = new Re({
			glslVersion: b,
			vertexShader: zi,
			fragmentShader: Bi,
			uniforms: {
				tColor: { value: this.scene.texture },
				uFullSize: { value: this.fullSize },
				uTilt: { value: 0 },
				uFocus: { value: e.focus },
				uBand: { value: e.band }
			},
			depthTest: !1,
			depthWrite: !1
		});
		let t = new a();
		t.setAttribute("position", new i(new Float32Array([
			-1,
			-1,
			0,
			3,
			-1,
			0,
			-1,
			3,
			0
		]), 3)), this.quad = new N(t, this.material), this.quad.frustumCulled = !1;
	}
	render(e, t, n, r) {
		e.getDrawingBufferSize(Vi), (Vi.x !== this.width || Vi.y !== this.height) && (this.width = Vi.x, this.height = Vi.y, this.scene.setSize(this.width, this.height), this.fullSize.set(this.width, this.height)), e.setRenderTarget(this.scene), e.render(t, n), this.material.uniforms.uTilt.value = r, e.setRenderTarget(null), e.render(this.quad, this.quadCamera);
	}
	precompile(e, t, n) {
		e.setRenderTarget(this.scene), e.compileAsync(t, n), e.setRenderTarget(null);
	}
	dispose() {
		this.scene.dispose(), this.material.dispose(), this.quad.geometry.dispose();
	}
}, Ui = 1.5, Wi = [
	1.25,
	1,
	.8
], Gi = 40, Ki = 90, qi = .25, Ji = 1 / 48, Yi = 1 / 56, Xi = 2, Zi = 12, Qi = 12, $i = 30, ea = 240, ta = class {
	levels;
	level = 0;
	frames = 0;
	warmUp = Ki;
	elapsed = 0;
	slow = 0;
	fast = 0;
	clock = 0;
	lastUpAt = -1e400;
	holdUntil = 0;
	hold = $i;
	constructor(e) {
		let t = Math.min(Math.max(e, 1), Ui);
		this.levels = [t, ...Wi.filter((e) => e < t - .05)];
	}
	get ratio() {
		return this.levels[this.level];
	}
	frame(e, t) {
		if (t) return this.frames = 0, this.elapsed = 0, this.slow = 0, this.fast = 0, this.level !== 0 && (this.level = 0, !0);
		if (e > qi) return !1;
		if (this.clock += e, this.warmUp > 0) return this.warmUp--, !1;
		if (this.elapsed += e, ++this.frames < Gi) return !1;
		let n = this.elapsed / this.frames;
		return this.frames = 0, this.elapsed = 0, this.slow = n > Ji ? this.slow + 1 : 0, this.fast = n < Yi ? this.fast + 1 : 0, this.slow >= Xi && this.level < this.levels.length - 1 ? (this.level++, this.slow = 0, this.clock - this.lastUpAt < Qi && (this.holdUntil = this.clock + this.hold, this.hold = Math.min(this.hold * 2, ea)), !0) : this.fast >= Zi && this.level > 0 && this.clock >= this.holdUntil && (this.level--, this.fast = 0, this.lastUpAt = this.clock, !0);
	}
}, na = 170, ra = .012, ia = 35e-5, aa = .02, oa = new me(), sa = 0, ca = -1, la = -1e400, ua = !1, da = "rest";
function fa() {
	ua = !0;
}
function pa() {
	ua = !1;
}
function ma(e, t, n) {
	if (t === ca) return da;
	ca = t;
	let r = e.matrixWorld.elements, i = oa.elements, a = 0;
	for (let e = 0; e < 11; e++) e !== 3 && e !== 7 && (a = Math.max(a, Math.abs(r[e] - i[e])));
	let o = Math.max(Math.abs(r[12] - i[12]), Math.abs(r[13] - i[13]), Math.abs(r[14] - i[14])), s = e.fov ?? 0;
	return (o > ra || a > ia || Math.abs(s - sa) > aa) && (la = n), oa.copy(e.matrixWorld), sa = s, n - la > na ? (da = "rest", ua = !1) : da = ua ? "user" : "travel", da;
}
// src/kit/base.ts
var ha = import.meta.url.slice(0, import.meta.url.lastIndexOf("/") + 1), ga = [
	"clear",
	"building",
	"spilling",
	"blocked",
	"uncertain"
], _a = class extends Error {
	constructor(e) {
		super(`OmniFlow world: ${e}`), this.name = "WorldUnavailable";
	}
};
function va(e, t, n) {
	return Math.min(Math.max(e, t), n);
}
var ya = typeof window < "u" && typeof window.matchMedia == "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
function ba() {
	return ya?.matches ?? !1;
}
// src/kit/crowd.ts
function xa(e, t, n, r) {
	let i = e.capacity ?? 256, a = Ri(i, e), o = new Float32Array(i * 2), s = null, c = 0, l = {
		object: a.object,
		capacity: i,
		get ready() {
			return a.ready;
		},
		whenReady: a.whenReady,
		spots: o,
		spotCount: 0,
		begin: () => {
			s = null, l.spotCount = 0, a.begin();
		},
		write: (e, t) => {
			a.write(e, t), l.spotCount < i && (o[l.spotCount * 2] = t.x, o[l.spotCount * 2 + 1] = t.z, l.spotCount++);
		},
		commit: (e) => {
			a.commit(e ?? t()), c = l.spotCount, n();
		},
		place: (e) => {
			s = e, n();
		},
		clear: () => {
			s = null, l.spotCount = 0, a.begin(), a.commit(t()), c = 0, n();
		},
		tick: (e) => {
			if (s) {
				l.spotCount = 0, a.begin();
				for (let e = 0; e < s.length && e < i; e++) {
					let t = s[e];
					a.write(e, t), o[e * 2] = t.x, o[e * 2 + 1] = t.z, l.spotCount++;
				}
				a.commit(e), c = l.spotCount;
			}
			return a.ready && c > 0;
		},
		remove: () => {
			r(l), l.dispose();
		},
		dispose: () => {
			a.object.removeFromParent(), a.dispose();
		}
	};
	return a.whenReady.then(n, () => void 0), l;
}
// src/scene/materials.ts
var J = {
	white: H(V.model),
	whiteTop: H(V.model, $t),
	ink: H(V.ink),
	inkTop: H(V.ink, $t),
	inkSoft: H(V.inkSoft),
	line: H(V.line),
	stone: H(V.garmentStone),
	gold: H(V.gold),
	goldTop: H(V.gold, $t),
	maroon: H(V.maroon),
	raya: H(V.raya),
	system: H(V.system),
	mirror: H(W(V.line, V.system, .06))
}, Sa = [
	H(W(V.ink, V.inkSoft, .12)),
	H(W(V.ink, V.inkSoft, .55)),
	H(V.garmentStone),
	H(W(V.garmentStone, V.model, .45)),
	H(W(V.model, V.garmentStone, .12)),
	H(W(V.maroon, V.ink, .22)),
	H(W(V.gold, V.ink, .42)),
	H(V.inkSoft)
], Ca = [
	.17,
	.1,
	.2,
	.15,
	.18,
	.09,
	.03,
	.08
], wa = {
	saturation: 1,
	uniform: { value: 1 }
};
function Ta(e) {
	e.uniforms.uFestive = wa.uniform, e.fragmentShader = e.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uFestive;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, uFestive );");
}
var Ea = new P({
	vertexColors: !0,
	roughness: .92,
	metalness: 0
}), Da = new P({
	vertexColors: !0,
	roughness: .38,
	metalness: 0
});
for (let e of [Ea, Da]) e.userData.festive = !0, e.onBeforeCompile = (e) => {
	ln(e), Ta(e);
}, e.customProgramCacheKey = () => "omniflow-model";
var Oa = new P({
	vertexColors: !0,
	roughness: .34,
	metalness: 0
});
function ka(e) {
	return e.userData.festive = !0, e.onBeforeCompile = Ta, e.customProgramCacheKey = () => "omniflow-festive", e;
}
function Aa() {
	let e = new ot(1, 1), t = new P({
		vertexColors: !0,
		roughness: .34,
		metalness: 0,
		transparent: !0
	});
	return t.userData.festive = !0, t.userData.solid = e, t.onBeforeCompile = (t) => {
		Ta(t), t.uniforms.uSolid = { value: e }, t.vertexShader = t.vertexShader.replace("#include <common>", "#include <common>\nattribute float aEnd;\nuniform vec2 uSolid;\nvarying float vSolid;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSolid = mix( uSolid.x, uSolid.y, aEnd );"), t.fragmentShader = t.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vSolid;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= vSolid;");
	}, t.customProgramCacheKey = () => "omniflow-frame", {
		material: t,
		solid: e
	};
}
new P({
	color: H(V.ink, $t),
	roughness: .6
}), H(V.system, $t), H(V.ink, $t);
function ja(e) {
	return new P({
		color: e,
		roughness: .75,
		transparent: !0,
		depthWrite: !1,
		side: m,
		polygonOffset: !0,
		polygonOffsetFactor: -2,
		polygonOffsetUnits: -2
	});
}
ja(H(V.ink, en));
var Ma = ja(H(V.model, $t)), Na = ka(ja(H(W(V.gold, V.model, .25), en))), Pa = ja(H(V.inkFaint, $t));
// src/scene/rand.ts
function Fa(e) {
	let t = e >>> 0;
	return () => {
		t = t + 0x6d2b79f5 >>> 0;
		let e = t;
		return e = Math.imul(e ^ e >>> 15, e | 1), e ^= e + Math.imul(e ^ e >>> 7, e | 61), ((e ^ e >>> 14) >>> 0) / 4294967296;
	};
}
function Ia(e) {
	let t = 0x811c9dc5;
	for (let n = 0; n < e.length; n++) t ^= e.charCodeAt(n), t = Math.imul(t, 16777619);
	return t >>> 0;
}
function Y(e, t, n) {
	return t + e() * (n - t);
}
function La(e, t) {
	return t[Math.min(t.length - 1, Math.floor(e() * t.length))];
}
function X(e, t) {
	return e() < t;
}
// src/scene/build/checkout.ts
function Ra(e, t, n) {
	let r = Pt.topY;
	e.satin.rbox(.24, .028, .2, .01, t, r + .014, n, J.ink, void 0, 1), e.satin.cyl(.014, .014, .2, t, r + .12, n, J.ink, void 0, 8), e.at(t + .01, r + .27, n, 0, () => {
		e.matte.rbox(.03, .24, .34, .01, 0, 0, 0, J.white, { rz: .26 }, 1), e.satin.box(.004, .2, .3, .017, .004, 0, J.ink, { rz: .26 });
	});
}
function za(e, t, n) {
	let r = Pt.topY;
	e.satin.cyl(.012, .016, .09, t, r + .045, n, J.ink, void 0, 8), e.matte.rbox(.085, .024, .15, .008, t, r + .1, n, J.white, { rz: .5 }, 1);
}
function Ba(e, t, n, r, i, a) {
	let o = Y(t, .24, .4) * a, s = Y(t, .2, .32) * a, c = Y(t, .085, .12), l = t(), u = l < .5 ? J.white : l < .72 ? J.stone : l < .9 ? J.maroon : J.gold;
	return e.at(n, r, i, Math.PI / 2 + Y(t, -.16, .16), () => {
		e.matte.rbox(c, o, s, .012, 0, o / 2, 0, u, void 0, 1), e.satin.cyl(.03, .03, .004, -c / 2 - .002, o * .62, 0, u === J.gold ? J.maroon : J.gold, { rz: Math.PI / 2 }, 12);
		for (let t of [-1, 1]) e.satin.rod(t * .02, o, -s * .2, t * .02, o + .07, 0, .004, J.ink, 5), e.satin.rod(t * .02, o + .07, 0, t * .02, o, s * .2, .004, J.ink, 5);
	}), c;
}
function Va(e, t, n, r, i) {
	let a = r, o = 3 + Math.floor(t() * 5);
	for (let r = 0; r < o; r++) {
		let r = Y(t, .008, .016), o = La(t, [
			J.white,
			J.white,
			J.stone,
			J.maroon,
			J.gold
		]);
		e.matte.box(.3 * Y(t, .9, 1.04), r, .4 * Y(t, .9, 1.04), n + Y(t, -.01, .01), a + r / 2, i + Y(t, -.012, .012), o, { ry: Y(t, -.08, .08) }), a += r;
	}
}
function Ha(e, t, n, r, i) {
	e.satin.cyl(.07, .08, .016, n, r + .008, i, J.ink, void 0, 16), e.satin.cyl(.008, .008, .3, n, r + .15, i, J.ink, void 0, 6);
	let a = r + .02;
	for (let r of [
		J.maroon,
		J.gold,
		J.white
	]) {
		let o = Y(t, .045, .07);
		e.matte.cyl(.062, .062, o, n, a + o / 2, i, r, void 0, 18), e.satin.cyl(.07, .07, .004, n, a + o + .002, i, J.stone, void 0, 18), a += o + .008;
	}
}
function Ua(e, t) {
	let n = bt[t], { w: r, d: i } = xt, a = .07, o = Pt.bodyHeight;
	e.at(n.x, 0, n.z, 0, () => {
		e.satin.box(r - .12, a, i - .12, 0, a / 2, 0, J.ink), e.matte.rbox(r, o - a, i, .022, 0, a + (o - a) / 2, 0, J.white), e.satin.rbox(r + .06, Pt.topY - o, i + .06, .014, 0, (o + Pt.topY) / 2, 0, J.inkTop), e.matte.rbox(.2, .03, i - .36, .01, -r / 2 - .09, .66, 0, J.whiteTop, void 0, 1), e.satin.box(.16, .012, .03, -r / 2 - .07, .64, -i / 2 + .26, J.ink), e.satin.box(.16, .012, .03, -r / 2 - .07, .64, i / 2 - .26, J.ink), e.matte.rbox(.5, .008, .62, .003, -.22, Pt.topY + .003, .34, J.stone, void 0, 1), Ra(e, r / 2 - .2, -.12), za(e, -r / 2 + .13, -.2);
		let t = Pt.poleDx, n = Pt.poleDz;
		e.satin.cyl(.034, .04, .03, t, Pt.topY + .015, n, J.ink, void 0, 12), e.satin.cyl(.014, .014, Pt.poleTopY - Pt.topY - .03, t, (Pt.poleTopY + Pt.topY) / 2, n, J.ink, void 0, 8), e.satin.cyl(.062, .03, .045, t, Pt.poleTopY - .04, n, J.ink, void 0, 16);
	});
}
function Wa(e) {
	let t = Fa(Ia("credenza")), n = 14.76, r = .44, i = 1.4000000000000001, a = 6.6;
	e.satin.box(.36, .06, 6.54, n, .03, i, J.ink), e.matte.rbox(r, .8400000000000001, a, .016, n, .48000000000000004, i, J.white), e.satin.box(.42, .012, 6.58, n, .906, i, J.ink), e.matte.rbox(.47, .026, 6.63, .009, n, .925, i, J.whiteTop, void 0, 1);
	for (let t = 1; t < 6; t++) e.satin.box(.004, .76, .008, n - r / 2 - .001, .48000000000000004, -1.9 + a / 6 * t, J.ink);
	let o = .9380000000000001, s = -1.6199999999999999, c = 0;
	for (; s < 4.4;) {
		let r = t();
		if (r < .14) s += Y(t, .3, .7);
		else if (r < .32) Va(e, t, n, o, s + .2), s += .4 + Y(t, .18, .4);
		else if (r < .44 && c < 2) Ha(e, t, n + Y(t, -.04, .04), o, s + .08), c++, s += .16 + Y(t, .16, .36);
		else {
			let r = 1 + Math.floor(t() * 4), i = Y(t, .75, 1.15);
			for (let a = 0; a < r; a++) s += Ba(e, t, n + Y(t, -.05, .05), o, s, i * Y(t, .9, 1.08)) + .012;
			s += Y(t, .2, .5);
		}
	}
}
function Ga(e) {
	for (let t = 0; t < bt.length; t++) Ua(e, t);
	Wa(e);
}
// src/scene/build/hairlines.ts
var Ka = `
  attribute vec3 aAxis;
  attribute vec3 aFace;
  attribute vec3 aHalf;
  attribute vec4 aTint;
  uniform vec2 uViewport;
  uniform float uFestive;
  varying vec4 vTint;
  varying vec3 vEdge;

  vec2 toPixels(vec4 clip) {
    return clip.xy / clip.w * uViewport * 0.5;
  }

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec3 axis = normalize(mat3(modelMatrix) * aAxis);
    // A flat line lies in the plane of the face it is inlaid in; a thread turns its width to the eye.
    vec3 face = dot(aFace, aFace) > 0.0 ? normalize(mat3(modelMatrix) * aFace) : normalize(cameraPosition - world.xyz);
    vec3 across = normalize(cross(axis, face));
    mat4 viewProjection = projectionMatrix * viewMatrix;
    vec4 centre = viewProjection * world;
    vec2 c = toPixels(centre);
    vec2 along = toPixels(viewProjection * vec4(world.xyz + axis * 0.25, 1.0)) - c;
    vec2 side = toPixels(viewProjection * vec4(world.xyz + across * aHalf.x, 1.0)) - c;
    float len = length(along);
    vec2 perp = len > 1e-4 ? vec2(-along.y, along.x) / len : vec2(0.0, 1.0);
    // Width as the eye sees it: across the drawn line, so a ribbon seen at a slant counts as thinner.
    float truePx = abs(dot(side, perp));
    float drawnPx = max(truePx, ${.62.toFixed(2)});
    float outerPx = drawnPx + 1.0;
    float turn = dot(side, perp) < 0.0 ? -1.0 : 1.0;
    gl_Position = centre;
    gl_Position.xy += perp * (outerPx * aHalf.y * turn) * 2.0 / uViewport * centre.w;
    vEdge = vec3(outerPx * aHalf.y, drawnPx, min(truePx / drawnPx, 1.0));
    vTint = aTint;
    vTint.rgb = mix(vec3(dot(aTint.rgb, vec3(0.2126, 0.7152, 0.0722))), aTint.rgb, mix(1.0, uFestive, aHalf.z));
  }
`, qa = "\n  varying vec4 vTint;\n  varying vec3 vEdge;\n  void main() {\n    float cover = clamp(vEdge.y + 0.5 - abs(vEdge.x), 0.0, 1.0) * vEdge.z;\n    gl_FragColor = vec4(vTint.rgb, vTint.a * cover);\n    if (gl_FragColor.a < 0.003) discard;\n    #include <tonemapping_fragment>\n    #include <colorspace_fragment>\n  }\n", Ja = new st(), Ya = new ot(1920, 1080), Xa = new Ge({
	vertexShader: Ka,
	fragmentShader: qa,
	uniforms: {
		uViewport: { value: Ya },
		uFestive: wa.uniform
	},
	transparent: !0,
	depthWrite: !1,
	side: m,
	polygonOffset: !0,
	polygonOffsetFactor: -1,
	polygonOffsetUnits: -4
});
function Za(e) {
	e.onBeforeRender = (e) => {
		e.getCurrentViewport(Ja), (Ya.x !== Ja.z || Ya.y !== Ja.w) && (Ya.set(Ja.z, Ja.w), Xa.uniformsNeedUpdate = !0);
	};
}
var Qa = class {
	position = [];
	axis = [];
	face = [];
	half = [];
	tint = [];
	index = [];
	vertex(e, t, n, r, i, a, o, s, c, l, u, d) {
		this.position.push(e, t, n), this.axis.push(r, i, a), this.face.push(o[0], o[1], o[2]), this.half.push(s, c, d), this.tint.push(l.r, l.g, l.b, u);
	}
	flat(e, t, n, r, i, a, o, s, c = 1, l = [
		0,
		1,
		0
	]) {
		let u = r - e, d = i - t, f = a - n, p = Math.hypot(u, d, f);
		if (p < 1e-6) return;
		let m = this.position.length / 3;
		for (let [m, h, g] of [[
			e,
			t,
			n
		], [
			r,
			i,
			a
		]]) for (let e of [-1, 1]) this.vertex(m, h, g, u / p, d / p, f / p, l, o / 2, e, s, c, 0);
		this.index.push(m, m + 1, m + 2, m + 2, m + 1, m + 3);
	}
	thread(e, t, n, r = 1, i = !1) {
		if (e.length < 2) return;
		let a = this.position.length / 3;
		for (let o = 0; o < e.length; o++) {
			let s = e[Math.max(o - 1, 0)], c = e[Math.min(o + 1, e.length - 1)], l = c[0] - s[0], u = c[1] - s[1], d = c[2] - s[2], f = Math.hypot(l, u, d) || 1;
			for (let a of [-1, 1]) this.vertex(e[o][0], e[o][1], e[o][2], l / f, u / f, d / f, [
				0,
				0,
				0
			], t / 2, a, n, r, +!!i);
			if (o > 0) {
				let e = a + (o - 1) * 2;
				this.index.push(e, e + 1, e + 2, e + 2, e + 1, e + 3);
			}
		}
	}
	build() {
		let e = new a();
		return e.setAttribute("position", new i(new Float32Array(this.position), 3)), e.setAttribute("aAxis", new i(new Float32Array(this.axis), 3)), e.setAttribute("aFace", new i(new Float32Array(this.face), 3)), e.setAttribute("aHalf", new i(new Float32Array(this.half), 3)), e.setAttribute("aTint", new i(new Float32Array(this.tint), 4)), e.setIndex(this.index), e.computeBoundingBox(), e.computeBoundingSphere(), e;
	}
}, $a = {
	x: Dt[0],
	z: Dt[1],
	ry: -.2,
	width: 1.2,
	height: 1.76,
	centreY: 1.12,
	thickness: .05
}, Z = {
	x: 4.75,
	z: I.z0 - R.thickness / 2,
	width: 5.4,
	height: 1.12,
	centreY: 2.62
}, eo = [
	13.4,
	3.62,
	I.z0 - R.thickness / 2
];
function to(e) {
	let t = (B.x0 + B.x1) / 2, n = (B.x1 - B.x0) / 2, r = (e - t) / n;
	return B.postHeight - .03 - B.sag * (1 - r * r);
}
function no(e, t) {
	let [n, r] = t;
	e.satin.cyl(It.baseRadius - .03, It.baseRadius, .022, n, .011, r, J.ink, void 0, 28), e.satin.cyl(It.postRadius, It.postRadius, It.postTop - .02, n, .02 + (It.postTop - .02) / 2, r, J.ink, void 0, 10), e.satin.cyl(.04, .04, .05, n, It.postTop - .025, r, J.ink, void 0, 12);
}
function ro(e) {
	let t = $a;
	e.at(t.x, 0, t.z, t.ry, () => {
		e.satin.rbox(t.width * .86, .03, .46, .01, 0, .015, 0, J.ink, void 0, 1), e.satin.box(.04, t.centreY - t.height / 2, .04, -t.width * .3, (t.centreY - t.height / 2) / 2, 0, J.ink), e.satin.box(.04, t.centreY - t.height / 2, .04, t.width * .3, (t.centreY - t.height / 2) / 2, 0, J.ink), e.matte.rbox(t.width, t.height, t.thickness, .014, 0, t.centreY, 0, J.white, void 0, 1), e.satin.box(t.width - .03, t.height - .03, .006, 0, t.centreY, -t.thickness / 2 - .002, J.ink);
	});
}
function io(e) {
	let t = Ot[1], n = dt.x0 + .06, r = dt.x1 - .06, i = .11, a = .07;
	for (let i of [n, r]) e.satin.rbox(.3, .03, .34, .01, i, .015, t, J.ink, void 0, 1), e.satin.rbox(a, Lt, a, .012, i, Lt / 2, t, J.ink, void 0, 1);
	e.satin.box(r - n + a, .012, .13999999999999999, (n + r) / 2, Lt + .006, t, J.ink), e.matte.rbox(r - n + .16, i, .18, .02, (n + r) / 2, Lt + .012 + i / 2, t, J.white, void 0, 1);
	for (let a of [n - .085, r + .085]) e.satin.box(.006, .07, .13, a, Lt + .012 + i / 2, t, J.gold);
	for (let i = 0; i < 4; i++) {
		let a = n + (i + .5) * (r - n) / 4;
		e.satin.box(.32, .006, .07, a, Lt - .002, t, J.ink);
	}
}
function ao(e) {
	let [t, n, r] = eo, i = R.height + R.cap;
	e.matte.rbox(.3, .16, .2, .02, t, i + .08, r, J.white, void 0, 1), e.satin.cyl(.018, .022, n - i - .16, t, (n + i + .16) / 2, r, J.ink, void 0, 10);
	for (let i = 0; i < 3; i++) {
		let a = i / 3 * Math.PI * 2 + .5;
		e.matte.rbox(.13, .46, .045, .014, t + Math.sin(a) * .1, n - .36, r + Math.cos(a) * .1, J.white, { ry: a }, 1);
	}
	e.satin.ball(.034, t, n + .01, r, J.system);
}
function oo(e) {
	let t = 11.4, n = .44, r = I.z0 + n / 2;
	e.satin.box(3.3400000000000003, .06, .36, 13.100000000000001, .03, r, J.ink), e.matte.rbox(3.4000000000000004, 1.16, n, .014, 13.100000000000001, .06 + .58, r, J.white);
	let i = .48571428571428577;
	for (let a = 0; a < 7; a++) {
		a > 0 && e.satin.box(.008, 1.06, .004, t + a * i, .06 + .58, r + n / 2 + .001, J.ink), e.satin.box(.012, .1, .014, t + (a + .82) * i, .78, r + n / 2 + .007, J.ink);
		for (let o = 0; o < 3; o++) e.satin.box(i * .42, .008, .003, t + (a + .5) * i, 1.02 + o * .035, r + n / 2 + .001, J.ink);
	}
	let a = I.z0 + .82;
	e.matte.rbox(2.3, .05, .34, .014, 13, .455, a, J.whiteTop, void 0, 1);
	for (let t of [-1, 1]) e.satin.box(.03, .43, .03, 13 + t * 1.02, .215, a - .12, J.ink), e.satin.box(.03, .43, .03, 13 + t * 1.02, .215, a + .12, J.ink);
}
var so = W(W(V.gold, V.model, .42), V.ink, .14), co = H(so), lo = {
	width: .02,
	tint: U(W(so, V.ink, .2)),
	alpha: .9,
	steps: 30
};
function uo(e, t, n) {
	let { x0: r, x1: i, zNorth: a, zSouth: o, postHeight: s, rows: c } = B, l = s - .03, u = .42;
	for (let n of [r, i]) {
		for (let r of [a, o]) {
			let i = r === a ? 1 : -1;
			e.satin.cyl(.17, .2, .035, n, .0175, r, J.ink, void 0, 24), e.satin.cyl(.05, .062, .1, n, .085, r, J.ink, void 0, 14), t.cyl(.04, .05, s - .13, n, .13 + (s - .13) / 2, r, co, void 0, 12), t.ball(.062, n, s + .03, r, J.gold), t.rod(n, l - u, r, n, l, r + i * u, .02, co, 6);
		}
		t.rod(n, l, a, n, l, o, .03, co);
		for (let e of c) t.ball(.042, n, l, e, J.gold);
	}
	for (let e of c) {
		let t = [];
		for (let n = 0; n <= lo.steps; n++) {
			let a = r + (i - r) * n / lo.steps;
			t.push([
				a,
				to(a),
				e
			]);
		}
		n.thread(t, lo.width, lo.tint, lo.alpha, !0);
	}
}
function fo(e) {
	let t = Z.centreY + Z.height / 2 + .07, n = R.height + R.cap;
	for (let r of [-1, 1]) {
		let i = Z.x + r * (Z.width / 2 + .07);
		e.satin.cyl(.05, .05, .03, i, n + .015, Z.z, J.ink, void 0, 12), e.satin.cyl(.02, .02, t - n, i, (t + n) / 2, Z.z, J.ink, void 0, 10), e.satin.ball(.032, i, t + .01, Z.z, J.gold);
	}
	e.satin.rod(Z.x - Z.width / 2 - .07, t - .05, Z.z, Z.x + Z.width / 2 + .07, t - .05, Z.z, .013, J.ink);
}
function po(e, t, n = new Qa()) {
	no(e, Et), no(e, yt), no(e, Tt), ro(e), io(e), ao(e), oo(e), uo(e, t, n), fo(e);
}
// node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js
var mo = new F();
function ho(e, t, n, r, i, a) {
	let o = 2 * Math.PI * i / 4, s = Math.max(a - 2 * i, 0), c = Math.PI / 4;
	mo.copy(t), mo[r] = 0, mo.normalize();
	let l = .5 * o / (o + s), u = 1 - mo.angleTo(e) / c;
	return Math.sign(mo[n]) === 1 ? u * l : s / (o + s) + l + l * (1 - u);
}
var go = class e extends r {
	constructor(e = 1, t = 1, n = 1, r = 2, i = .1) {
		let a = r * 2 + 1;
		if (i = Math.min(e / 2, t / 2, n / 2, i), super(1, 1, 1, a, a, a), this.type = "RoundedBoxGeometry", this.parameters = {
			width: e,
			height: t,
			depth: n,
			segments: r,
			radius: i
		}, a === 1) return;
		let o = this.toNonIndexed();
		this.index = null, this.attributes.position = o.attributes.position, this.attributes.normal = o.attributes.normal, this.attributes.uv = o.attributes.uv;
		let s = new F(), c = new F(), l = new F(e, t, n).divideScalar(2).subScalar(i), u = this.attributes.position.array, d = this.attributes.normal.array, f = this.attributes.uv.array, p = u.length / 6, m = new F(), h = .5 / a;
		for (let r = 0, a = 0; r < u.length; r += 3, a += 2) switch (s.fromArray(u, r), c.copy(s), c.x -= Math.sign(c.x) * h, c.y -= Math.sign(c.y) * h, c.z -= Math.sign(c.z) * h, c.normalize(), u[r + 0] = l.x * Math.sign(s.x) + c.x * i, u[r + 1] = l.y * Math.sign(s.y) + c.y * i, u[r + 2] = l.z * Math.sign(s.z) + c.z * i, d[r + 0] = c.x, d[r + 1] = c.y, d[r + 2] = c.z, Math.floor(r / p)) {
			case 0:
				m.set(1, 0, 0), f[a + 0] = ho(m, c, "z", "y", i, n), f[a + 1] = 1 - ho(m, c, "y", "z", i, t);
				break;
			case 1:
				m.set(-1, 0, 0), f[a + 0] = 1 - ho(m, c, "z", "y", i, n), f[a + 1] = 1 - ho(m, c, "y", "z", i, t);
				break;
			case 2:
				m.set(0, 1, 0), f[a + 0] = 1 - ho(m, c, "x", "z", i, e), f[a + 1] = ho(m, c, "z", "x", i, n);
				break;
			case 3:
				m.set(0, -1, 0), f[a + 0] = 1 - ho(m, c, "x", "z", i, e), f[a + 1] = 1 - ho(m, c, "z", "x", i, n);
				break;
			case 4:
				m.set(0, 0, 1), f[a + 0] = 1 - ho(m, c, "x", "y", i, e), f[a + 1] = 1 - ho(m, c, "y", "x", i, t);
				break;
			case 5: m.set(0, 0, -1), f[a + 0] = ho(m, c, "x", "y", i, e), f[a + 1] = 1 - ho(m, c, "y", "x", i, t);
		}
	}
	static fromJSON(t) {
		return new e(t.width, t.height, t.depth, t.segments, t.radius);
	}
}, _o = 4096, vo = 1, yo = 96, bo = class {
	size = _o;
	widthM = [];
	heightM = [];
	weight = [];
	rects = /* @__PURE__ */ new Int32Array();
	fixed = -1;
	density = 0;
	add(e, t, n = 1) {
		return this.widthM.push(e), this.heightM.push(t), this.weight.push(n), this.widthM.length - 1;
	}
	addAnchor(e, t, n = 1) {
		return this.fixed = this.add(e, t, n), this.fixed;
	}
	get count() {
		return this.widthM.length;
	}
	rect(e, t) {
		let n = e * 4;
		return t.x = this.rects[n], t.y = this.rects[n + 1], t.w = this.rects[n + 2], t.h = this.rects[n + 3], t.turned = this.heightM[e] > this.widthM[e], t;
	}
	static place(e, t, n, r, i, a) {
		let o = e.turned ? n : t, s = e.turned ? t : n;
		i[a] = (e.x + .5 + o * (e.w - 1)) / r, i[a + 1] = (e.y + .5 + s * (e.h - 1)) / r;
	}
	pack() {
		let e = this.count, t = Array.from({ length: e }, (e, t) => t).filter((e) => e !== this.fixed), n = new Int32Array(e), r = new Int32Array(e);
		this.rects = new Int32Array(e * 4);
		let i = yo;
		for (let a = 0; a < 60; a++) {
			let a = this.size - 2;
			for (let t = 0; t < e; t++) {
				let e = i * this.weight[t], o = Math.max(this.widthM[t], this.heightM[t]), s = Math.min(this.widthM[t], this.heightM[t]);
				n[t] = Math.min(a, Math.max(1, Math.ceil(o * e))), r[t] = Math.min(a, Math.max(1, Math.ceil(s * e)));
			}
			if (t.sort((e, t) => r[t] - r[e] || n[t] - n[e] || e - t), this.place(t, n, r)) {
				this.density = i;
				return;
			}
			i *= .96;
		}
		throw Error("lightmap atlas: charts do not fit");
	}
	place(e, t, n) {
		let r = this.size, i = this.rects, a = 6, o = 6;
		if (this.fixed >= 0) {
			let e = this.fixed;
			if (a = 6 + t[e] + 2, o = n[e] + 2, a > r || o > r) return !1;
			i[e * 4] = 7, i[e * 4 + 1] = vo, i[e * 4 + 2] = t[e], i[e * 4 + 3] = n[e];
		}
		let s = [{
			left: a,
			bottom: o,
			x: a,
			y: 0,
			shelf: 0
		}, {
			left: 0,
			bottom: r,
			x: 0,
			y: o,
			shelf: 0
		}];
		for (let a of e) {
			let e = t[a] + 2, o = n[a] + 2, c = !1;
			for (let l of s) {
				if (l.x + e > r || l.y + Math.max(l.shelf, o) > l.bottom) {
					if (l.x === l.left || l.left + e > r || l.y + l.shelf + o > l.bottom) continue;
					l.y += l.shelf, l.x = l.left, l.shelf = 0;
				}
				i[a * 4] = l.x + vo, i[a * 4 + 1] = l.y + vo, i[a * 4 + 2] = t[a], i[a * 4 + 3] = n[a], l.x += e, o > l.shelf && (l.shelf = o), c = !0;
				break;
			}
			if (!c) return !1;
		}
		return !0;
	}
}, xo = /* @__PURE__ */ new WeakMap();
function So(e, t) {
	let n = xo.get(e);
	if (n) return n;
	let r = t.length / 3, i = new Uint8Array(r), a = new Float32Array(r * 2), o = (/* @__PURE__ */ new Float32Array(12)).fill(1e400), s = (/* @__PURE__ */ new Float32Array(12)).fill(-1e400);
	for (let e = 0; e < r; e += 3) {
		let n = e * 3, r = t[n + 3] - t[n], c = t[n + 4] - t[n + 1], l = t[n + 5] - t[n + 2], u = t[n + 6] - t[n], d = t[n + 7] - t[n + 1], f = t[n + 8] - t[n + 2], p = c * f - l * d, m = l * u - r * f, h = r * d - c * u, g = Math.abs(p), _ = Math.abs(m), v = Math.abs(h), y = g >= _ && g >= v ? 0 : _ >= v ? 1 : 2, b = y * 2 + +((y === 0 ? p : y === 1 ? m : h) < 0), x = (y + 1) % 3, S = (y + 2) % 3;
		for (let n = 0; n < 3; n++) {
			let r = e + n, c = t[r * 3 + x], l = t[r * 3 + S];
			i[r] = b, a[r * 2] = c, a[r * 2 + 1] = l, c < o[b * 2] && (o[b * 2] = c), l < o[b * 2 + 1] && (o[b * 2 + 1] = l), c > s[b * 2] && (s[b * 2] = c), l > s[b * 2 + 1] && (s[b * 2 + 1] = l);
		}
	}
	let c = /* @__PURE__ */ new Float32Array(12);
	for (let e = 0; e < 12; e++) c[e] = s[e] >= o[e] ? s[e] - o[e] : -1;
	for (let e = 0; e < r; e++) {
		let t = i[e];
		a[e * 2] -= o[t * 2], a[e * 2 + 1] -= o[t * 2 + 1];
	}
	let l = {
		dir: i,
		local: a,
		extent: c
	};
	return xo.set(e, l), l;
}
// src/scene/build/GeoBatch.ts
var Co = new r(1, 1, 1).toNonIndexed(), wo = /* @__PURE__ */ new Map();
function To(e, t) {
	let n = wo.get(e);
	if (!n) {
		let r = t();
		n = r.index ? r.toNonIndexed() : r, wo.set(e, n);
	}
	return n;
}
var Eo = (e) => Math.round(e * 1e3), Do = class {
	atlas;
	chunks = [];
	vertexCount = 0;
	stack = [new me()];
	m = new me();
	local = new me();
	n3 = new pe();
	v = new F();
	q = new Fe();
	e = new g();
	s = new F();
	p = new F();
	lightmapWeight = 1;
	constructor(e = null) {
		this.atlas = e;
	}
	at(e, t, n, r, i) {
		let a = this.stack[this.stack.length - 1], o = new me().makeRotationY(r).setPosition(e, t, n);
		this.stack.push(new me().multiplyMatrices(a, o)), i(), this.stack.pop();
	}
	within(e, t) {
		let n = this.stack[this.stack.length - 1];
		this.stack.push(new me().multiplyMatrices(n, e)), t(), this.stack.pop();
	}
	add(e, t, n, r, i, a, o = 1, s = 1, c = 1) {
		let l = e.index ? To(`nonindexed:${e.uuid}`, () => e.toNonIndexed()) : e;
		this.e.set(a?.rx ?? 0, a?.ry ?? 0, a?.rz ?? 0, "YXZ"), this.q.setFromEuler(this.e), this.local.compose(this.p.set(t, n, r), this.q, this.s.set(o, s, c)), this.m.multiplyMatrices(this.stack[this.stack.length - 1], this.local), this.n3.getNormalMatrix(this.m);
		let u = l.getAttribute("position").array, d = l.getAttribute("normal").array, f = new Float32Array(u.length), p = new Float32Array(d.length);
		for (let e = 0; e < u.length; e += 3) this.v.set(u[e], u[e + 1], u[e + 2]).applyMatrix4(this.m), f[e] = this.v.x, f[e + 1] = this.v.y, f[e + 2] = this.v.z, this.v.set(d[e], d[e + 1], d[e + 2]).applyMatrix3(this.n3).normalize(), p[e] = this.v.x, p[e + 1] = this.v.y, p[e + 2] = this.v.z;
		let m = null, h = null;
		if (this.atlas) {
			m = So(l, u), h = /* @__PURE__ */ new Int32Array(6);
			let e = this.m.elements, t = [
				Math.hypot(e[0], e[1], e[2]),
				Math.hypot(e[4], e[5], e[6]),
				Math.hypot(e[8], e[9], e[10])
			];
			for (let e = 0; e < 6; e++) {
				let n = e >> 1, r = m.extent[e * 2] * t[(n + 1) % 3], i = m.extent[e * 2 + 1] * t[(n + 2) % 3];
				h[e] = m.extent[e * 2] >= 0 ? this.atlas.add(r, i, this.lightmapWeight) : -1;
			}
		}
		this.chunks.push({
			position: f,
			normal: p,
			r: i.r,
			g: i.g,
			b: i.b,
			unwrap: m,
			charts: h
		}), this.vertexCount += u.length / 3;
	}
	box(e, t, n, r, i, a, o, s) {
		this.add(Co, r, i, a, o, s, e, t, n);
	}
	rbox(e, t, n, r, i, a, o, s, c, l = 2) {
		let u = To(`rbox:${Eo(e)}:${Eo(t)}:${Eo(n)}:${Eo(r)}:${l}`, () => new go(e, t, n, l, r));
		this.add(u, i, a, o, s, c);
	}
	cyl(e, t, n, r, i, a, o, s, c = 12) {
		let l = To(`cyl:${Eo(e)}:${Eo(t)}:${c}`, () => new f(e, t, 1, c, 1));
		this.add(l, r, i, a, o, s, 1, n, 1);
	}
	rod(e, t, n, r, i, a, o, s, c = 8) {
		let l = r - e, u = i - t, d = a - n, p = Math.hypot(l, u, d);
		if (p < 1e-6) return;
		let m = To(`cyl:${Eo(o)}:${Eo(o)}:${c}`, () => new f(o, o, 1, c, 1)), h = new me().compose(new F((e + r) / 2, (t + i) / 2, (n + a) / 2), new Fe().setFromUnitVectors(new F(0, 1, 0), new F(l / p, u / p, d / p)), new F(1, p, 1));
		this.within(h, () => this.add(m, 0, 0, 0, s));
	}
	ball(e, t, n, r, i, a = 1, o = 1, s = 1, c = 14) {
		let l = To(`ball:${c}`, () => new Xe(1, c, Math.max(6, Math.round(c * .7))));
		this.add(l, t, n, r, i, void 0, e * a, e * o, e * s);
	}
	get triangles() {
		return this.vertexCount / 3;
	}
	build() {
		let e = new Float32Array(this.vertexCount * 3), t = new Float32Array(this.vertexCount * 3), n = new Float32Array(this.vertexCount * 3), r = this.atlas ? new Float32Array(this.vertexCount * 2) : null, o = {
			x: 0,
			y: 0,
			w: 0,
			h: 0,
			turned: !1
		}, s = 0;
		for (let i of this.chunks) {
			if (r && this.atlas && i.unwrap && i.charts) {
				let { dir: e, local: t, extent: n } = i.unwrap, a = this.atlas.size, c = s / 3 * 2, l = -1;
				for (let s = 0; s < e.length; s++) {
					let u = e[s];
					u !== l && (this.atlas.rect(i.charts[u], o), l = u);
					let d = n[u * 2] > 0 ? t[s * 2] / n[u * 2] : .5, f = n[u * 2 + 1] > 0 ? t[s * 2 + 1] / n[u * 2 + 1] : .5;
					bo.place(o, d, f, a, r, c + s * 2);
				}
			}
			e.set(i.position, s), t.set(i.normal, s);
			for (let e = 0; e < i.position.length; e += 3) n[s + e] = i.r, n[s + e + 1] = i.g, n[s + e + 2] = i.b;
			s += i.position.length;
		}
		let c = new a();
		return c.setAttribute("position", new i(e, 3)), c.setAttribute("normal", new i(t, 3)), c.setAttribute("color", new i(n, 3)), r && c.setAttribute("uv1", new i(r, 2)), c.computeBoundingBox(), c.computeBoundingSphere(), this.chunks = [], c;
	}
}, Oo = .012, ko = H(W(W(V.maroon, V.system, .06), V.ink, .14));
function Ao() {
	let e = new Do(), t = .25, n = .84, r = -.24 - t * n;
	e.cyl(Oo, Oo, .22, 0, -.11, 0, J.gold, void 0, 6), e.cyl(.07, .1, .06, 0, -.235, 0, J.gold, void 0, 16), e.ball(t, 0, r, 0, ko, 1, n, 1, 20);
	let i = new nt(.253, .011, 5, 28);
	for (let t = 0; t < 4; t++) e.add(i, 0, r, 0, J.gold, { ry: t * Math.PI / 4 }, 1, n, 1);
	return i.dispose(), e.cyl(.1, .07, .06, 0, -.6649999999999999, 0, J.gold, void 0, 16), e.ball(.03, 0, -.72, 0, J.gold), e.cyl(.024, .03, .035, 0, -.7599999999999999, 0, J.gold, void 0, 10), e.cyl(.026, .044, .27, 0, -.9099999999999999, 0, J.gold, void 0, 10), e.build();
}
function jo() {
	let e = new Do(), t = .31, n = t * Math.SQRT2 / 2, r = -.2 - n;
	e.cyl(Oo, Oo, .2, 0, -.1, 0, J.gold, void 0, 6), e.rbox(t, t, .11, .022, 0, r, 0, J.raya, { rz: Math.PI / 4 });
	for (let t of [1, -1]) for (let n of [Math.PI / 4, -Math.PI / 4]) for (let i of [
		-.085,
		0,
		.085
	]) {
		let a = -Math.sin(n) * i, o = Math.cos(n) * i;
		e.box(.28, .034, .005, a, r + o, t * .057 + (n > 0 ? .0015 : 0) * t, J.gold, { rz: n });
	}
	let i = r - n;
	return e.box(.03, .3, .006, -.04, i - .13, 0, J.gold, { rz: -.22 }), e.box(.03, .26, .006, .04, i - .11, .004, J.raya, { rz: .24 }), e.ball(.026, 0, i + .005, 0, J.gold), e.build();
}
function Mo() {
	let e = new Do(), t = .21, n = .075, r = .03, i = t * .8, a = Math.hypot(n, r), o = (t * t - i * i + a * a) / (2 * a), s = Math.atan2(r, n), c = Math.acos(o / t), l = Math.acos((o - a) / i), u = new Ke();
	u.absarc(0, 0, t, s + c, s - c + Math.PI * 2, !1), u.absarc(n, r, i, s - l, s + l - Math.PI * 2, !0), u.closePath();
	let d = new _(u, {
		depth: .02,
		bevelEnabled: !0,
		bevelThickness: .008,
		bevelSize: .008,
		bevelSegments: 2,
		curveSegments: 28
	});
	d.translate(0, 0, -.01);
	let f = new Ke();
	for (let e = 0; e < 10; e++) {
		let t = Math.PI / 2 + e * Math.PI / 5, n = e % 2 == 0 ? .062 : .026;
		e === 0 ? f.moveTo(Math.cos(t) * n, Math.sin(t) * n) : f.lineTo(Math.cos(t) * n, Math.sin(t) * n);
	}
	f.closePath();
	let p = new _(f, {
		depth: .02,
		bevelEnabled: !0,
		bevelThickness: .006,
		bevelSize: .006,
		bevelSegments: 1
	});
	return p.translate(0, 0, -.01), e.cyl(Oo, Oo, .2, 0, -.1, 0, J.gold, void 0, 6), e.add(d, 0, -.41000000000000003, 0, J.gold), e.add(p, .085, -.38, 0, J.gold), e.cyl(.004, .004, .16, 0, -.69, 0, J.raya, void 0, 5), e.ball(.03, 0, -.78, 0, J.raya), d.dispose(), p.dispose(), e.build();
}
function No() {
	let e = new Do(), { x: t, z: n, width: r, height: i, centreY: a } = Z, o = .014;
	for (let o of [1, -1]) e.box(r, .035, .03, t, a + o * (i / 2 - .07), n, J.gold);
	for (let o = 0; o < 8; o++) {
		let s = t - r / 2 + .2 + o * (r - .4) / 7;
		e.cyl(.006, .006, .09, s, a + i / 2 + .03, n, J.gold, void 0, 5);
	}
	for (let s of [1, -1]) {
		let c = t + s * (r / 2 - .02);
		e.ball(.035, c, a - i / 2 - .03, n + o, J.gold), e.cyl(.02, .04, .24, c, a - i / 2 - .18, n + o, J.gold, void 0, 10);
	}
	return e.build();
}
var Po = null;
function Fo() {
	return Po ??= {
		lantern: Ao(),
		ketupat: jo(),
		crescent: Mo(),
		bannerTrim: No()
	}, Po;
}
// src/scene/build/garments.ts
function Io(e) {
	let t = new Ke();
	t.moveTo(e[0][0], e[0][1]);
	for (let n = 1; n < e.length; n++) t.lineTo(e[n][0], e[n][1]);
	for (let n = e.length - 1; n >= 0; n--) t.lineTo(-e[n][0], e[n][1]);
	return t.closePath(), t;
}
var Lo = .07;
function Ro(e, t) {
	let n = Math.min(.014, t * .3), r = -Math.min(...e.map((e) => e[1])), i = new _(Io(e), {
		depth: t - n * 2,
		bevelEnabled: !0,
		bevelThickness: n,
		bevelSize: n,
		bevelSegments: 2,
		curveSegments: 1
	});
	i.translate(0, 0, -(t - n * 2) / 2);
	let a = i.index ? i.toNonIndexed() : i;
	a !== i && i.dispose();
	let o = a.getAttribute("position");
	for (let e = 0; e < o.count; e++) {
		let t = Math.min(Math.max((-o.getY(e) - Lo) / (r - Lo), 0), 1);
		o.setZ(e, o.getZ(e) * (1 - .5800000000000001 * Math.sqrt(t)));
	}
	return a.computeVertexNormals(), {
		geo: a,
		width: Math.max(...e.map((e) => e[0])) * 2,
		length: r,
		thickness: t
	};
}
var zo = {
	top: Ro([
		[.045, 0],
		[.2, -.055],
		[.215, -.2],
		[.168, -.215],
		[.172, -.66]
	], .05),
	dress: Ro([
		[.04, 0],
		[.165, -.05],
		[.15, -.3],
		[.128, -.42],
		[.2, -1.06]
	], .045),
	jacket: Ro([
		[.05, 0],
		[.225, -.06],
		[.232, -.52],
		[.205, -.535],
		[.205, -.8]
	], .075),
	trousers: Ro([
		[.13, -.02],
		[.135, -.2],
		[.125, -.9]
	], .055)
}, Bo = {
	tops: [["top", .8], ["jacket", .2]],
	mixed: [
		["top", .45],
		["dress", .2],
		["jacket", .15],
		["trousers", .2]
	],
	long: [
		["dress", .6],
		["trousers", .25],
		["top", .15]
	],
	outer: [
		["jacket", .65],
		["top", .2],
		["trousers", .15]
	]
};
function Vo(e, t, n) {
	let r = e() * n.reduce((e, t) => e + t, 0);
	for (let e = 0; e < t.length; e++) if (r -= n[e], r <= 0) return t[e];
	return t[t.length - 1];
}
function Ho(e) {
	return Vo(e, Sa, Ca);
}
function Uo(e, t, n, r, i, a) {
	let o = .075, s = n + Y(t, .02, .07), c = 0, l = Ho(t);
	for (; s < r - .04;) {
		if (X(t, a.gapChance)) {
			s += Y(t, .22, .5);
			continue;
		}
		c <= 0 && (l = Ho(t), c = Math.round(Y(t, a.runLength[0], a.runLength[1]))), c--;
		let n = zo[Vo(t, Bo[a.mix].map((e) => e[0]), Bo[a.mix].map((e) => e[1]))], u = Y(t, .88, 1.12), d = Y(t, .75, 1.2), f = Math.min(Y(t, .8, 1.2), (a.maxDrop - o) / n.length), p = n.thickness * d + Y(t, .022, .06);
		if (s += p / 2, s > r - .02) break;
		let m = Math.PI / 2 + (X(t, .12) ? Y(t, .3, .55) * (X(t, .5) ? 1 : -1) : Y(t, -.2, .2)), h = Y(t, -.06, .06), g = o + Y(t, -.012, .018), _ = X(t, .14) ? Ho(t) : l;
		if (e.matte.add(n.geo, s, i - g, Y(t, -.012, .012), _, {
			ry: m,
			rz: h
		}, u, f, d), e.satin.cyl(.007, .007, g + .02, s, i - g / 2 + .01, 0, J.ink, void 0, 5), X(t, a.tagShare)) {
			let r = X(t, .5) ? 1 : -1;
			e.satin.box(.004, .085, .055, s + n.thickness * d / 2 + .004, i - o - .3 * f, r * n.width * u * .3, J.gold, { rx: Y(t, -.2, .2) });
		}
		s += p / 2;
	}
}
var Wo = {
	thickness: 2.1,
	step: .105
};
function Go(e, t, n, r, i, a, o, s) {
	let c = Ho(t);
	for (let l = 0; l < a; l++) {
		let a = zo[Vo(t, Bo[o].map((e) => e[0]), Bo[o].map((e) => e[1]))], u = Math.min(Y(t, .9, 1.1), (s - .075) / a.length), d = n + .07 + l * Wo.step, f = r - .075 - l * .012;
		e.matte.add(a.geo, d, f, i, c, { ry: Math.PI / 2 + Y(t, -.05, .05) }, 1, u, Wo.thickness), e.satin.cyl(.007, .007, .09, d, r - .03 - l * .012, i, J.ink, void 0, 5);
	}
}
function Ko(e, t, n, r, i, a, o) {
	let s = zo[Vo(t, Bo.mixed.map((e) => e[0]), Bo.mixed.map((e) => e[1]))], c = Math.min(Y(t, .9, 1.1), o / s.length);
	e.matte.add(s.geo, n, r, i, Ho(t), {
		ry: a + Y(t, -.06, .06),
		rz: Y(t, -.04, .04)
	}, .92, c, .8);
}
function qo(e, t, n, r, i, a, o, s = .32, c = .26) {
	let l = o ?? Ho(t), u = r;
	for (let r = 0; r < a; r++) {
		let r = Y(t, .03, .046), a = X(t, .2) ? Ho(t) : l;
		e.matte.rbox(s * Y(t, .93, 1.03), r, c * Y(t, .93, 1.03), Math.min(.013, r * .42), n + Y(t, -.012, .012), u + r / 2, i + Y(t, -.012, .012), a, { ry: Y(t, -.07, .07) }, 1), u += r;
	}
}
// src/scene/build/racks.ts
var Jo = .034, Yo = .016, Xo = {
	A1: "single",
	A2: "double",
	A3: "shelf",
	A4: "shelf",
	A5: "single",
	A6: "double",
	B1: "double",
	B2: "single",
	B3: "shelf",
	B4: "double"
}, Zo = {
	A1: "long",
	A2: "tops",
	A3: "mixed",
	A4: "outer",
	A5: "mixed",
	A6: "tops",
	B1: "tops",
	B2: "long",
	B3: "mixed",
	B4: "outer"
};
function Qo(e, t, n, r, i) {
	e.satin.cyl(.006, .006, .2, t, n + .1, r, J.ink, void 0, 5), e.at(t, n + .29, r, i, () => {
		e.satin.rbox(.26, .19, .014, .006, 0, 0, 0, J.gold, void 0, 1), e.satin.box(.2, .022, .003, 0, -.045, .0085, J.maroon), e.satin.box(.2, .022, .003, 0, -.045, -.0085, J.maroon);
	});
}
function $o(e, t, n, r) {
	e.satin.rbox(Jo, r, Jo, .008, t, r / 2, 0, J.ink, void 0, 1), e.satin.rbox(.046, .03, n, .008, t, .015, 0, J.ink, void 0, 1), e.satin.cyl(.022, .022, .012, t, .006, n / 2 - .03, J.ink, void 0, 8), e.satin.cyl(.022, .022, .012, t, .006, -n / 2 + .03, J.ink, void 0, 8);
}
function es(e, t, n) {
	let r = Xo[t.id] ?? La(n, [
		"single",
		"double",
		"shelf"
	]), i = Zo[t.id] ?? "mixed", a = t.w / 2, o = t.d - .06, s = .07, c = {
		tagShare: t.zone === "A" ? .34 : .26,
		runLength: [3, 7],
		gapChance: Y(n, .03, .1)
	}, l = Y(n, -.035, .035);
	e.at(t.x, 0, t.z, l, () => {
		if (r === "single") {
			let t = Y(n, 1.56, 1.66);
			if ($o(e, -a + s, o, t + .03), $o(e, a - s, o, t + .03), e.satin.rod(-a + .01, t, 0, a - .01, t, 0, Yo, J.ink), e.satin.rod(-a + s, .2, 0, a - s, .2, 0, .011, J.ink), Uo(e, n, -a + s + .05, a - s - .05, t, {
				...c,
				mix: i,
				maxDrop: t - .26
			}), X(n, .7)) {
				let r = X(n, .5) ? 1 : -1;
				e.satin.rod(r * (a - s), t - .02, 0, r * (a + .24), t - .07, 0, .012, J.ink), e.at(r * (a - s), 0, 0, r === 1 ? 0 : Math.PI, () => Go(e, n, .04, t - .03, 0, 3, i, t - .3));
			}
			Qo(e, (X(n, .5) ? 1 : -1) * (a - s), t + .03, 0, Y(n, -.25, .25));
		} else if (r === "double") {
			let t = Y(n, 1.84, 1.92), r = t - .88;
			$o(e, -a + s, o, t + .03), $o(e, a - s, o, t + .03), e.satin.rod(-a + .01, t, 0, a - .01, t, 0, Yo, J.ink), e.satin.rod(-a + s, r, 0, a - s, r, 0, Yo, J.ink), Uo(e, n, -a + s + .05, a - s - .05, t, {
				...c,
				mix: "tops",
				maxDrop: .8
			}), Uo(e, n, -a + s + .05, a - s - .05, r, {
				...c,
				mix: i === "long" ? "tops" : i,
				maxDrop: r - .18,
				gapChance: c.gapChance + .05
			}), X(n, .5) && Qo(e, 0, t + .016, 0, Y(n, -.2, .2));
		} else {
			let r = Y(n, 1.46, 1.54), l = r + .2;
			$o(e, -a + s, o, l), $o(e, a - s, o, l), e.satin.rod(-a + s, r, 0, a - s, r, 0, Yo, J.ink), e.satin.rod(-a + s, .2, 0, a - s, .2, 0, .011, J.ink), e.matte.rbox(t.w - .04, .036, .44, .012, 0, l + .018, 0, J.whiteTop, void 0, 1), Uo(e, n, -a + s + .05, a - s - .05, r, {
				...c,
				mix: i,
				maxDrop: r - .26
			});
			let u = Math.floor((t.w - .3) / .4), d = -((u - 1) * .4) / 2, f = Math.floor(n() * u);
			for (let t = 0; t < u; t++) t === f ? Qo(e, d + t * .4, l + .036, 0, Y(n, -.3, .3)) : X(n, .16) || qo(e, n, d + t * .4, l + .036, Y(n, -.03, .03), 1 + Math.floor(n() * 4));
		}
	});
}
function ts(e, t, n) {
	let r = t.w - .1, i = t.d - .1, a = t.id === "A8";
	e.at(t.x, 0, t.z, Y(n, -.03, .03), () => {
		if (a) e.satin.box(r - .14, .07, i - .14, 0, .035, 0, J.ink), e.matte.rbox(r, .81, i, .02, 0, .07 + .405, 0, J.white), e.matte.rbox(r * .42, .2, i * .5, .016, 0, .98, 0, J.white);
		else {
			for (let t of [-1, 1]) for (let n of [-1, 1]) e.satin.rbox(Jo, .84, Jo, .008, t * (r / 2 - .05), .42, n * (i / 2 - .05), J.ink, void 0, 1);
			e.satin.rod(-r / 2 + .05, .3, -i / 2 + .05, r / 2 - .05, .3, -i / 2 + .05, .011, J.ink), e.satin.rod(-r / 2 + .05, .3, i / 2 - .05, r / 2 - .05, .3, i / 2 - .05, .011, J.ink), e.matte.rbox(r - .16, .03, i - .16, .01, 0, .325, 0, J.white, void 0, 1), e.matte.rbox(r, .045, i, .016, 0, .8575, 0, J.whiteTop);
			let t = Math.floor((r - .3) / .44);
			for (let r = 0; r < t; r++) X(n, .3) || qo(e, n, -((t - 1) * .44) / 2 + r * .44, .34, Y(n, -.12, .12), 2 + Math.floor(n() * 4));
		}
		let t = Math.floor((r - .16) / .4), o = Math.floor((i - .12) / .34), s = Math.floor(n() * t), c = Math.floor(n() * o);
		for (let l = 0; l < t; l++) {
			let u = Ho(n);
			for (let d = 0; d < o; d++) {
				let f = -((t - 1) * .4) / 2 + l * .4, p = -((o - 1) * .34) / 2 + d * .34, m = a && Math.abs(f) < r * .21 + .16 && Math.abs(p) < i * .25 + .13, h = .88 + (m ? .2 : 0);
				l === s && d === c ? Qo(e, f, h, p, Y(n, -.3, .3)) : m && (Math.abs(f) > r * .21 - .16 || Math.abs(p) > i * .25 - .13) || X(n, .1) || qo(e, n, f, h, p, 2 + Math.floor(n() * 5), u);
			}
		}
	});
}
function ns(e, t, n, r, i, a) {
	let o = .42, s = Math.round(i / 1.25), c = i / s;
	e.at(n, 0, r, a, () => {
		e.satin.box(i - .04, .06, .36, 0, .03, 0, J.ink), e.matte.box(i, 1.1199999999999999, .03, 0, .6199999999999999, -.195, J.white);
		for (let t = 0; t <= s; t++) e.matte.box(.03, 1.1199999999999999, o, -i / 2 + t * c, .6199999999999999, 0, J.white);
		let n = [
			.06,
			.44,
			.82,
			1.18
		];
		for (let t of n) e.matte.box(i, .028, o, 0, t + .014, 0, J.whiteTop);
		for (let r = 0; r < s; r++) {
			let a = -i / 2 + (r + .5) * c, o = Math.floor((c - .1) / .37);
			n.forEach((n, r) => {
				let i = Ho(t);
				for (let s = 0; s < o; s++) {
					if (X(t, r === 3 ? .35 : .14)) continue;
					let c = r === 3 ? 4 : 6;
					qo(e, t, a - (o - 1) * .37 / 2 + s * .37, n + .028, .02, 2 + Math.floor(t() * (c - 1)), i, .31, .3);
				}
			}), X(t, .4) && Qo(e, a + Y(t, -.2, .2), 1.208, -.08, Y(t, -.2, .2));
		}
	});
}
function rs(e) {
	for (let t of ht) {
		let n = Fa(Ia(t.id));
		t.kind === "rail" ? es(e, t, n) : ts(e, t, n);
	}
	ns(e, Fa(Ia("wall-A")), -14.79, .8, 6.4, Math.PI / 2), ns(e, Fa(Ia("wall-B")), 4.75, -9.79, 7.6, 0);
}
// src/scene/build/shell.ts
var is = class {
	matte;
	satin;
	lines = new Qa();
	constructor(e = null) {
		this.matte = new Do(e), this.satin = new Do(e);
	}
	at(e, t, n, r, i) {
		this.matte.at(e, t, n, r, () => this.satin.at(e, t, n, r, i));
	}
}, as = 4.4, os = U(V.ink), ss = .002, cs = R.capWidth * 1.25;
function ls(e, t, n, r, i, a) {
	e.lines.flat(t, a + ss, n, r, a + ss, i, cs, os);
}
function us(e, t, n, r, i) {
	let a = new Ke();
	return a.moveTo(e + i, t), a.lineTo(n - i, t), a.absarc(n - i, t + i, i, -Math.PI / 2, 0, !1), a.lineTo(n, r - i), a.absarc(n - i, r - i, i, 0, Math.PI / 2, !1), a.lineTo(e + i, r), a.absarc(e + i, r - i, i, Math.PI / 2, Math.PI, !1), a.lineTo(e, t + i), a.absarc(e + i, t + i, i, Math.PI, Math.PI * 1.5, !1), a;
}
function ds(e) {
	let t = .045, n = us(Mt.x0 + t, -Mt.z1 + t, Mt.x1 - t, -Mt.z0 - t, z.cornerRadius - t), r = new _(n, {
		depth: z.thickness - t * 2,
		bevelEnabled: !0,
		bevelThickness: t,
		bevelSize: t,
		bevelSegments: 4,
		curveSegments: 14
	});
	r.rotateX(-Math.PI / 2), r.translate(0, z.top - z.thickness + t, 0), e.matte.lightmapWeight = .3, e.matte.add(r, 0, 0, 0, J.whiteTop), e.matte.lightmapWeight = 1, r.dispose();
}
function fs(e, t, n) {
	let r = R.thickness, i = I.z0, a = I.z1 + r, o = new Ke();
	o.moveTo(i, z.top), o.lineTo(a, z.top), o.lineTo(a, R.frontHeight), o.lineTo(as, R.height), o.lineTo(i, R.height), o.closePath();
	let s = new _(o, {
		depth: r,
		bevelEnabled: !1
	});
	s.rotateY(-Math.PI / 2);
	let c = t + n * r / 2;
	s.translate(c + r / 2, 0, 0), e.matte.add(s, 0, 0, 0, J.white), s.dispose();
	let l = R.capWidth;
	ls(e, c, i - r / 2 + l / 2, c, as, R.height);
	let u = I.z1 + r / 2 + l / 2, d = (R.height - R.frontHeight) / (a - as), f = u - as, p = f * d, m = Math.atan2(p, f), h = ss * Math.cos(m), g = ss * Math.sin(m);
	e.lines.flat(c, R.height + h, as + g, c, R.height - p + h, u + g, cs, os, 1, [
		0,
		Math.cos(m),
		Math.sin(m)
	]);
}
function ps(e, t, n, r, i, a, o = t, s = n) {
	let c = a - z.top;
	e.matte.box(n - t, c, i - r, (t + n) / 2, z.top + c / 2, (r + i) / 2, J.white), ls(e, o, (r + i) / 2, s, (r + i) / 2, a);
}
function ms(e, t, n) {
	let r = R.thickness;
	e.satin.rbox(n - t, .02, r, .006, (t + n) / 2, .006, I.z1 + r / 2, J.goldTop, void 0, 1);
}
function hs(e) {
	let t = R.thickness;
	ds(e);
	let n = I.x0 - t / 2, r = I.x1 + t / 2, i = R.capWidth / 2;
	ps(e, I.x0 - t, I.x1 + t, I.z0 - t, I.z0, R.height, n - i, r + i), fs(e, I.x0, -1), fs(e, I.x1, 1), ps(e, I.x0, dt.x0, I.z1, I.z1 + t, R.frontHeight, n + i, dt.x0), ps(e, dt.x1, ft.x0, I.z1, I.z1 + t, R.frontHeight), ps(e, ft.x1, I.x1, I.z1, I.z1 + t, R.frontHeight, ft.x1, r - i), ms(e, dt.x0, dt.x1), ms(e, ft.x0, ft.x1);
}
// src/scene/live/shared.ts
var gs = {
	wash: .02,
	heat: .025,
	border: .03,
	chevron: .034,
	obstruction: .038,
	forecast: .042,
	disc: .046,
	route: .05,
	dimension: .054
}, _s = {
	laneLightY: Pt.poleTopY,
	curtainTopY: Nt.doorHeight,
	counterBarY: Lt,
	standTopY: It.postTop
}, vs = {
	ink: U(V.ink),
	inkSoft: U(V.inkSoft),
	inkFaint: U(V.inkFaint),
	line: U(V.line),
	model: U(V.model),
	floor: U(V.floor),
	card: U(V.card),
	system: U(V.system),
	clear: U(V.clear),
	building: U(V.building),
	spilling: U(V.spilling),
	blocked: U(V.blocked),
	uncertain: U(V.uncertain),
	gold: U(V.gold),
	maroon: U(V.maroon),
	raya: U(V.raya),
	stone: U(V.garmentStone)
}, ys = {
	ink: H(V.ink),
	inkSoft: H(V.inkSoft),
	system: H(V.system),
	white: H(V.model),
	stone: H(V.garmentStone),
	gold: H(V.gold),
	maroon: H(V.maroon),
	raya: H(V.raya),
	uncertain: H(V.uncertain)
}, bs = {
	clear: U(zt.clear),
	building: U(zt.building),
	spilling: U(zt.spilling),
	blocked: U(zt.blocked)
};
vs.clear, vs.building, vs.blocked;
var xs = "\n  #include <tonemapping_fragment>\n  #include <colorspace_fragment>\n";
// src/scene/live/screens.ts
function Ss(e, t) {
	let n = document.createElement("canvas");
	n.width = e, n.height = t;
	let r = n.getContext("2d");
	if (!r) throw Error("2d canvas is not available");
	let i = new o(n);
	return i.colorSpace = He, i.minFilter = ae, i.magFilter = M, i.anisotropy = 8, {
		ctx: r,
		texture: i,
		w: e,
		h: t
	};
}
function Cs(e, t, n) {
	e.font = `${t} ${n}px ${Bt.family}`;
}
function ws(e) {
	let t = !0, n = Bt.family.split(",")[0];
	return Promise.all([document.fonts.load(`700 40px ${n}`), document.fonts.load(`600 40px ${n}`)]).then(() => {
		t && e();
	}).catch(() => {}), () => {
		t = !1;
	};
}
function Ts(e, t, n, r, i, a) {
	e.beginPath(), e.roundRect(t, n, r, i, a);
}
function Es(e, t) {
	let { ctx: n, w: r, h: i } = e, a = t === "cny" ? V.maroon : V.raya;
	n.fillStyle = V.model, n.fillRect(0, 0, r, i), n.fillStyle = a, n.fillRect(0, 0, r, i * .34), n.fillStyle = V.gold, n.fillRect(0, i * .34, r, 8), n.save(), n.translate(r / 2, i * .17), n.rotate(-.16), n.fillStyle = V.gold, Ts(n, -58, -40, 116, 80, 14), n.fill(), n.fillStyle = a, n.beginPath(), n.arc(-34, 0, 9, 0, Math.PI * 2), n.fill(), n.restore(), n.fillStyle = V.ink, n.textAlign = "center", n.textBaseline = "alphabetic", Cs(n, 700, 150), n.fillText("Sale", r / 2, i * .68), n.fillStyle = V.inkSoft, Cs(n, 600, 50), n.fillText("Zone A", r / 2, i * .84), e.texture.needsUpdate = !0;
}
function Ds(e, t) {
	let { ctx: n, w: r, h: i } = e;
	n.fillStyle = V.ink, n.fillRect(0, 0, r, i);
	let a = t.find((e) => e.state === "opening"), o = Math.max(t.length, 1), s = Math.min((r - 22 * (o + 1)) / o, i * .56), c = a ? 30 : (i - s) / 2, l = (r - (s * o + 22 * (o - 1))) / 2;
	n.textAlign = "center", n.textBaseline = "middle", t.forEach((e, t) => {
		let r = l + t * (s + 22);
		Ts(n, r, c, s, s, 22), e.state === "open" ? (n.fillStyle = V.card, n.fill(), n.fillStyle = V.ink) : e.state === "opening" ? (n.fillStyle = V.system, n.fill(), n.fillStyle = V.card) : (n.strokeStyle = V.inkSoft, n.lineWidth = 4, n.stroke(), n.fillStyle = V.inkSoft), Cs(n, 700, s * .62), n.fillText(String(e.id), r + s / 2, c + s / 2 + s * .03);
	}), a && (n.fillStyle = V.card, Cs(n, 600, 38), n.fillText(`Counter ${a.id} opening`, r / 2, c + s + (i - c - s) / 2)), e.texture.needsUpdate = !0;
}
function Os(e, t, n) {
	let { ctx: r, w: i, h: a } = e;
	r.fillStyle = V.ink, r.fillRect(0, 0, i, a), r.textAlign = "center", r.textBaseline = "alphabetic", r.fillStyle = n ? V.card : V.uncertain, Cs(r, 700, 210), r.fillText(n ? String(t) : "?", i / 2, a * .62), r.fillStyle = n ? t > 0 ? V.clear : V.inkSoft : V.uncertain, Ts(r, i / 2 - 74, a * .74, 148, 12, 6), r.fill(), r.fillStyle = V.inkFaint, Cs(r, 600, 40), r.fillText("free", i / 2, a * .9), e.texture.needsUpdate = !0;
}
// src/kit/text.ts
var ks = 160;
function As(e, t) {
	let n = document.createElement("canvas"), r = n.getContext("2d");
	if (!r) throw Error("2d canvas is not available");
	let i = t.weight ?? 700, a = (t.spacing ?? 0) * ks, s = () => {
		r.font = `${i} ${ks}px ${Bt.family}`, "letterSpacing" in r && (r.letterSpacing = `${a}px`), r.textAlign = "center", r.textBaseline = "middle";
	}, c = new o(n);
	c.colorSpace = He, c.minFilter = ae, c.magFilter = M, c.anisotropy = 8;
	let l = new P({
		map: c,
		color: t.paint,
		roughness: .72,
		metalness: 0,
		transparent: !0,
		depthWrite: !1,
		polygonOffset: !0,
		polygonOffsetFactor: -2,
		polygonOffsetUnits: -2
	});
	t.doubleSide && (l.side = m);
	let u = new N(new Ae(1, 1), l);
	t.flat && (u.rotation.x = -Math.PI / 2), u.renderOrder = t.renderOrder ?? -10, u.receiveShadow = t.receiveShadow ?? !1;
	let d = () => {
		s();
		let i = Math.ceil(r.measureText(e).width + 24), o = Math.ceil(ks * 1.3);
		n.width = i, n.height = o, s(), r.clearRect(0, 0, i, o), r.fillStyle = "#ffffff", r.fillText(e, i / 2 + a / 2, 110.4);
		let l = t.size / ks;
		u.scale.set(i * l, o * l, 1), c.needsUpdate = !0;
	};
	d();
	let f = ws(d);
	return {
		mesh: u,
		dispose: () => {
			f(), u.geometry.dispose(), l.dispose(), c.dispose();
		}
	};
}
// src/kit/parts.ts
var js = new P({
	vertexColors: !0,
	roughness: .92,
	metalness: 0
}), Ms = ka(new P({
	vertexColors: !0,
	roughness: .5,
	metalness: 0
})), Ns = ka(new P({
	color: H(V.maroon),
	roughness: .85
})), Ps = new P({
	color: ys.ink,
	roughness: .38,
	metalness: 0
}), Fs = new P({
	color: ys.maroon,
	roughness: .85,
	metalness: 0
}), Is = W(W(V.gold, V.model, .42), V.ink, .14), Ls = H(Is), Rs = U(W(Is, V.ink, .2));
function zs(e) {
	let t = new N(e, Xa);
	return t.renderOrder = 40, Za(t), t;
}
var Bs = H(W(V.gold, V.model, .25), en);
function Vs(e, t) {
	let n = new x();
	n.name = t;
	for (let [t, r] of [[e.matte, js], [e.satin, Oa]]) {
		if (t.getAttribute("position").count === 0) continue;
		let e = new N(t, r);
		e.castShadow = !0, e.receiveShadow = !0, n.add(e);
	}
	return n;
}
function Hs(e, t, n, r) {
	let o = e.getAttribute("position").array, s = e.getAttribute("normal").array, c = e.getAttribute("color").array, l = [];
	for (let e = 0; e < o.length; e += 9) {
		let n = !0;
		for (let r = 0; r < 9 && n; r += 3) {
			let i = o[e + r], a = o[e + r + 2];
			n = i >= t.x0 && i <= t.x1 && a >= t.z0 && a <= t.z1;
		}
		n && l.push(e);
	}
	let u = new Float32Array(l.length * 9), d = new Float32Array(l.length * 9), f = new Float32Array(l.length * 9);
	l.forEach((e, t) => {
		for (let i = 0; i < 9; i++) u[t * 9 + i] = o[e + i] - (i % 3 == 0 ? n : i % 3 == 2 ? r : 0), d[t * 9 + i] = s[e + i], f[t * 9 + i] = c[e + i];
	});
	let p = new a();
	return p.setAttribute("position", new i(u, 3)), p.setAttribute("normal", new i(d, 3)), p.setAttribute("color", new i(f, 3)), p.computeBoundingBox(), p.computeBoundingSphere(), p;
}
function Us(e, t, n, r) {
	return {
		matte: Hs(e.matte, t, n, r),
		satin: Hs(e.satin, t, n, r)
	};
}
var Ws = {}, Gs = /* @__PURE__ */ new Map();
function Ks(e) {
	let t = new is();
	return e(t), {
		matte: t.matte.build(),
		satin: t.satin.build()
	};
}
function qs() {
	let e = Gs.get("counter");
	if (!e) {
		Ws.checkout ??= Ks(Ga);
		let t = bt[0];
		e = Us(Ws.checkout, {
			x0: t.x - xt.w / 2 - .4,
			x1: t.x + xt.w / 2 + .2,
			z0: t.z - xt.d / 2 - .2,
			z1: t.z + xt.d / 2 + .2
		}, t.x, t.z), Gs.set("counter", e);
	}
	return e;
}
function Js(e) {
	let t = `rack:${e}`, n = Gs.get(t);
	if (!n) {
		let r = ht.find((t) => t.id === e);
		if (!r) throw Error(`OmniFlow world: no rack "${e}". Known: ${ht.map((e) => e.id).join(", ")}`);
		Ws.racks ??= Ks(rs), n = Us(Ws.racks, {
			x0: r.x - r.w / 2 - .3,
			x1: r.x + r.w / 2 + .3,
			z0: r.z - r.d / 2 - .45,
			z1: r.z + r.d / 2 + .45
		}, r.x, r.z), Gs.set(t, n);
	}
	return n;
}
function Ys() {
	let e = Gs.get("stand");
	if (!e) {
		Ws.fixtures ??= Ks((e) => po(e, new Do()));
		let t = It.baseRadius + .05;
		e = Us(Ws.fixtures, {
			x0: Et[0] - t,
			x1: Et[0] + t,
			z0: Et[1] - t,
			z1: Et[1] + t
		}, Et[0], Et[1]), Gs.set("stand", e);
	}
	return e;
}
function Xs(e) {
	let t = R.thickness + z.lip;
	return {
		x0: e.x0 - t,
		z0: e.z0 - t,
		x1: e.x1 + t,
		z1: e.z1 + t
	};
}
function Zs(e, t, n, r, i) {
	let a = new Ke();
	return a.moveTo(e + i, t), a.lineTo(n - i, t), a.absarc(n - i, t + i, i, -Math.PI / 2, 0, !1), a.lineTo(n, r - i), a.absarc(n - i, r - i, i, 0, Math.PI / 2, !1), a.lineTo(e + i, r), a.absarc(e + i, r - i, i, Math.PI / 2, Math.PI, !1), a.lineTo(e, t + i), a.absarc(e + i, t + i, i, Math.PI, Math.PI * 1.5, !1), a;
}
function Qs(e) {
	let t = .045, n = Zs(e.x0 + t, -e.z1 + t, e.x1 - t, -e.z0 - t, z.cornerRadius - t), r = new _(n, {
		depth: z.thickness - t * 2,
		bevelEnabled: !0,
		bevelThickness: t,
		bevelSize: t,
		bevelSegments: 4,
		curveSegments: 14
	});
	r.rotateX(-Math.PI / 2), r.translate(0, z.top - z.thickness + t, 0);
	let i = new Do();
	i.add(r, 0, 0, 0, J.whiteTop), r.dispose();
	let a = new N(i.build(), js);
	return a.castShadow = !0, a.receiveShadow = !0, a.name = "slab", a;
}
var $s = (e) => Number.isInteger(e) ? `${e}.0` : `${e}`, ec = 4, tc = `
varying vec2 vPlan;
uniform vec4 uBands[${ec}];
const float TILE = 1.2;
const float JOINT = 0.02;
float planHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float planNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(mix(planHash(i), planHash(i + vec2(1.0, 0.0)), u.x), mix(planHash(i + vec2(0.0, 1.0)), planHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float planRect(vec2 p, vec4 r) {
  vec2 d = abs(p - r.xy) - r.zw;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float planJoint(float c) {
  float d = fwidth(c);
  float dist = abs(fract(c / TILE - 0.5) - 0.5) * TILE;
  float w = max(JOINT, d);
  return (1.0 - smoothstep(w * 0.5 - d * 0.5, w * 0.5 + d * 0.5, dist)) * min(1.0, JOINT / w);
}
`, nc = `
{
  vec2 pp = vPlan;
  float px = max(fwidth(pp.x), fwidth(pp.y));
  float tileTone = planHash(floor(pp / TILE)) - 0.5;
  float mottle = planNoise(pp * 0.42) * 0.6 + planNoise(pp * 2.6) * 0.4 - 0.5;
  vec3 base = diffuseColor.rgb * (1.0 + tileTone * 0.02 + mottle * 0.034);
  float walk = 0.0;
  for (int i = 0; i < ${ec}; i++) {
    if (uBands[i].z > 0.0) walk = max(walk, 1.0 - smoothstep(-px, px, planRect(pp, uBands[i])));
  }
  base *= mix(1.0, ${$s(1.045)}, walk);
  float joint = max(planJoint(pp.x), planJoint(pp.y));
  base *= 1.0 - joint * 0.2;
  diffuseColor.rgb = base;
}
`;
function rc(e, t = []) {
	let n = { value: Array.from({ length: ec }, (e, n) => {
		let r = t[n];
		return r ? new st((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, (r.x1 - r.x0) / 2, (r.z1 - r.z0) / 2) : new st(0, 0, 0, 0);
	}) }, r = new P({
		color: H(V.floor, $t),
		roughness: .58,
		metalness: 0
	});
	r.onBeforeCompile = (e) => {
		e.uniforms.uBands = n, e.vertexShader = e.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPlan;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlan = (modelMatrix * vec4(position, 1.0)).xz;"), e.fragmentShader = e.fragmentShader.replace("#include <common>", `#include <common>\n${tc}`).replace("#include <color_fragment>", `#include <color_fragment>\n${nc}`);
	}, r.customProgramCacheKey = () => "omniflow-kit-floor";
	let i = new Ae(e.x1 - e.x0, e.z1 - e.z0).rotateX(-Math.PI / 2), a = new N(i, r);
	return a.position.set((e.x0 + e.x1) / 2, 0, (e.z0 + e.z1) / 2), a.receiveShadow = !0, a.name = "floor", a;
}
var ic = .96, ac = .87, oc = {
	poleR: .03,
	baseTopR: .17,
	baseBottomR: .19,
	baseH: .035,
	ballR: .045
}, sc = {
	height: .05,
	width: .04
}, cc = 1.6, lc = null, uc = null;
function dc() {
	if (!lc) {
		let e = new f(oc.baseTopR, oc.baseBottomR, oc.baseH, 24).translate(0, oc.baseH / 2, 0), t = new f(oc.poleR, oc.poleR, ic - oc.baseH, 12).translate(0, oc.baseH + (ic - oc.baseH) / 2, 0), n = new Xe(oc.ballR, 14, 10).translate(0, ic, 0);
		lc = Qn([
			e,
			t,
			n
		]);
		for (let r of [
			e,
			t,
			n
		]) r.dispose();
	}
	return uc ??= new r(1, sc.height, sc.width), {
		post: lc,
		belt: uc
	};
}
var fc = new me(), pc = new F(), mc = new Fe(), hc = new F(), gc = new F(0, 1, 0);
function _c(e, t) {
	let { post: n, belt: r } = dc(), i = new D(n, Ps, e), a = new D(r, Fs, t);
	for (let e of [i, a]) e.instanceMatrix.setUsage(h), e.frustumCulled = !1, e.castShadow = !0, e.receiveShadow = !0;
	let o = new x();
	return o.name = "stanchions", o.add(i, a), {
		group: o,
		set: (e, t, n, r, o) => {
			for (let n = 0; n < t; n++) {
				let t = o ? o[n] : 1;
				fc.makeScale(t, t, t).setPosition(e[n * 2], 0, e[n * 2 + 1]), fc.toArray(i.instanceMatrix.array, n * 16);
			}
			i.count = t;
			let s = 0;
			for (let t = 0; t < r; t++) {
				let r = n[t * 2], i = n[t * 2 + 1], c = o ? (Math.min(o[r], o[i]) - .9) / .1 : 1;
				if (c <= 0) continue;
				let l = e[i * 2] - e[r * 2], u = e[i * 2 + 1] - e[r * 2 + 1];
				pc.set((e[r * 2] + e[i * 2]) / 2, ac, (e[r * 2 + 1] + e[i * 2 + 1]) / 2), mc.setFromAxisAngle(gc, -Math.atan2(u, l)), hc.set(Math.max(Math.hypot(l, u), .001), Math.min(c, 1), 1), fc.compose(pc, mc, hc), fc.toArray(a.instanceMatrix.array, s * 16), s++;
			}
			a.count = s, i.instanceMatrix.needsUpdate = !0, a.instanceMatrix.needsUpdate = !0;
		}
	};
}
var vc = .028, yc = new Te();
function bc(e, t) {
	let n = new D(Fo()[e], Ms, t.length);
	n.receiveShadow = !0, n.name = e;
	let r = (e) => {
		t.forEach((t, r) => {
			yc.position.set(t.x, t.y, t.z), yc.rotation.set(Math.sin(e * 1.05 + t.phase) * vc, t.yaw, Math.sin(e * .83 + t.phase2) * vc * .7), yc.scale.setScalar(t.scale), yc.updateMatrix(), n.setMatrixAt(r, yc.matrix);
		}), n.instanceMatrix.needsUpdate = !0;
	};
	return r(0), n.computeBoundingSphere(), {
		mesh: n,
		pose: r
	};
}
function xc(e, t) {
	let n = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map(), a = (n, r, a) => (r && (n.position.set(r.x, 0, r.z), n.rotation.y = r.ry ?? 0), e.add(n), a && i.set(n, a), t(), n);
	return {
		counter: (e) => {
			let t = Vs(qs(), "counter"), n = null;
			return e.number !== void 0 && (n = As(String(e.number), {
				size: .4,
				paint: H(V.model, $t),
				weight: 700,
				flat: !0
			}), n.mesh.position.set(.36, Pt.topY + .002, .52), t.add(n.mesh)), a(t, e, () => n?.dispose());
		},
		stanchions: (e) => {
			let t = [], n = [], r = (e, n) => {
				for (let r = 0; r < t.length / 2; r++) if (Math.hypot(t[r * 2] - e, t[r * 2 + 1] - n) < .06) return r;
				return t.push(e, n), t.length / 2 - 1;
			};
			if (e.length > 0) {
				let t = r(e[0][0], e[0][1]);
				for (let i = 1; i < e.length; i++) {
					let [a, o] = e[i - 1], [s, c] = e[i], l = Math.max(1, Math.ceil(Math.hypot(s - a, c - o) / cc));
					for (let e = 1; e <= l; e++) {
						let i = r(a + (s - a) * e / l, o + (c - o) * e / l);
						i !== t && n.push(t, i), t = i;
					}
				}
			}
			let i = _c(Math.max(t.length / 2, 1), Math.max(n.length / 2, 1));
			return i.set(t, t.length / 2, n, n.length / 2), a(i.group, void 0, () => i.group.children.forEach((e) => e.dispose()));
		},
		wall: ({ from: e, to: t, height: n = R.height, thickness: r = R.thickness }) => {
			let i = Math.hypot(t[0] - e[0], t[1] - e[1]), o = new is(), s = n - z.top;
			o.matte.box(i, s, r, 0, z.top + s / 2, 0, J.white), ls(o, -i / 2, 0, i / 2, 0, n);
			let c = {
				matte: o.matte.build(),
				satin: o.satin.build()
			}, l = Vs(c, "wall"), u = zs(o.lines.build());
			return l.add(u), l.position.set((e[0] + t[0]) / 2, 0, (e[1] + t[1]) / 2), l.rotation.y = -Math.atan2(t[1] - e[1], t[0] - e[0]), a(l, void 0, () => {
				c.matte.dispose(), c.satin.dispose(), u.geometry.dispose();
			});
		},
		rack: (e) => a(Vs(Js(e.like ?? "A2"), "rack"), e),
		stand: (e) => a(Vs(Ys(), "stand"), e),
		lanterns: ({ from: e, to: t, count: r, height: i = B.postHeight, posts: o = !0, kind: s = "lantern" }) => {
			let c = Math.hypot(t[0] - e[0], t[1] - e[1]), l = r ?? Math.max(1, Math.floor((c - 1.6) / 1.9) + 1), u = i - .03, d = Math.min(B.sag, c * .03), f = (n) => {
				let r = n * 2 - 1;
				return [
					e[0] + (t[0] - e[0]) * n,
					u - d * (1 - r * r),
					e[1] + (t[1] - e[1]) * n
				];
			}, p = new is(), m = new Do();
			if (o) for (let [n, r] of [e, t]) p.satin.cyl(.17, .2, .035, n, .0175, r, J.ink, void 0, 24), p.satin.cyl(.05, .062, .1, n, .085, r, J.ink, void 0, 14), m.cyl(.04, .05, i - .13, n, .13 + (i - .13) / 2, r, Ls, void 0, 12), m.ball(.062, n, i + .03, r, J.gold);
			let h = Math.max(8, Math.round(c / .45));
			p.lines.thread(Array.from({ length: h + 1 }, (e, t) => f(t / h)), .02, Rs, .9, !0);
			let g = {
				matte: p.matte.build(),
				satin: p.satin.build()
			}, _ = Vs(g, "lanterns"), v = zs(p.lines.build());
			_.add(v);
			let y = m.build(), b = new N(y, Oa);
			b.receiveShadow = !0, _.add(b);
			let x = Fa(88 + Math.round(e[0] * 31 + e[1] * 17)), S = -Math.atan2(t[1] - e[1], t[0] - e[0]), C = bc(s, Array.from({ length: l }, (e, t) => {
				let [n, r, i] = f((t + .5) / l);
				return {
					x: n,
					y: r,
					z: i,
					scale: B.scales[t % 2],
					yaw: S + (x() - .5) * .5,
					phase: x() * Math.PI * 2,
					phase2: x() * Math.PI * 2
				};
			}));
			return _.add(C.mesh), n.set(_, C.pose), a(_, void 0, () => {
				n.delete(_), g.matte.dispose(), g.satin.dispose(), y.dispose(), v.geometry.dispose(), C.mesh.dispose();
			});
		},
		banner: (e) => {
			let t = e.width ?? 5.4, n = e.height ?? 1.12, i = e.y ?? 2.62, o = e.text ?? "SALE", s = new x();
			s.name = "banner";
			let c = new r(t, n, .016), l = new N(c, Ns);
			l.position.y = i, l.castShadow = !0, l.receiveShadow = !0;
			let u = new Do();
			for (let e of [1, -1]) u.box(t, n / 1.12 * .035, .03, 0, i + e * (n / 2 - n / 1.12 * .07), 0, J.gold);
			for (let e of [1, -1]) {
				let r = e * (t / 2 - .02);
				u.ball(.035, r, i - n / 2 - .03, .014, J.gold), u.cyl(.02, .04, .24, r, i - n / 2 - .18, .014, J.gold, void 0, 10);
			}
			let d = u.build(), f = new N(d, Ms);
			f.castShadow = !0;
			let p = As(o, {
				size: n / 1.12 * .66,
				paint: Bs,
				weight: 700,
				spacing: .16,
				doubleSide: !1
			});
			p.mesh.position.set(0, i - .01, .011);
			let m = As(o, {
				size: n / 1.12 * .66,
				paint: Bs,
				weight: 700,
				spacing: .16
			});
			m.mesh.position.set(0, i - .01, -.011), m.mesh.rotation.y = Math.PI, s.add(l, f, p.mesh, m.mesh);
			let h = null;
			if (e.posts !== !1) {
				let e = new is(), r = i + n / 2 + .07;
				for (let n of [-1, 1]) {
					let i = n * (t / 2 + .07);
					e.satin.cyl(.17, .2, .035, i, .0175, 0, J.ink, void 0, 24), e.satin.cyl(.02, .02, r, i, r / 2, 0, J.ink, void 0, 10), e.satin.ball(.032, i, r + .01, 0, J.gold);
				}
				e.satin.rod(-t / 2 - .07, r - .05, 0, t / 2 + .07, r - .05, 0, .013, J.ink);
				for (let r = 0; r < 8; r++) e.satin.cyl(.006, .006, .09, -t / 2 + .2 + r * (t - .4) / 7, i + n / 2 + .03, 0, J.gold, void 0, 5);
				h = {
					matte: e.matte.build(),
					satin: e.satin.build()
				}, s.add(Vs(h, "banner-frame"));
			}
			return a(s, e, () => {
				c.dispose(), d.dispose(), p.dispose(), m.dispose(), h?.matte.dispose(), h?.satin.dispose();
			});
		},
		lettering: (n, r, a) => {
			let o = As(n, a), s = new x();
			return s.name = "lettering", s.add(o.mesh), s.position.set(r.x, r.y ?? (a.flat ? .003 : 0), r.z), s.rotation.y = r.ry ?? 0, e.add(s), i.set(s, () => o.dispose()), t(), s;
		},
		build: (e, t) => {
			let n = new is();
			e(n, J);
			let r = {
				matte: n.matte.build(),
				satin: n.satin.build()
			}, i = Vs(r, "built"), o = n.lines.build();
			return o.getAttribute("position").count > 0 && i.add(zs(o)), a(i, t, () => {
				r.matte.dispose(), r.satin.dispose(), o.dispose();
			});
		},
		remove: (e) => {
			e.removeFromParent(), i.get(e)?.(), i.delete(e), n.delete(e), t();
		},
		tick: (e) => {
			for (let t of n.values()) t(e);
			return n.size > 0;
		},
		dispose: () => {
			for (let [e, t] of i) e.removeFromParent(), t();
			i.clear(), n.clear();
		}
	};
}
function Sc(e, t = "side") {
	return H(e, t === "top" ? $t : en);
}
var Cc = /* @__PURE__ */ new Uint8Array(8), wc = /* @__PURE__ */ new Uint8Array(16);
function Tc(e, t, n, r) {
	return (e[n * 2] - e[t * 2]) * (e[r * 2 + 1] - e[t * 2 + 1]) - (e[n * 2 + 1] - e[t * 2 + 1]) * (e[r * 2] - e[t * 2]);
}
function Ec(e, t, n) {
	for (let e = 0; e < t; e++) Cc[e] = e;
	for (let n = 1; n < t; n++) {
		let t = Cc[n], r = n - 1;
		for (; r >= 0 && (e[Cc[r] * 2] > e[t * 2] || e[Cc[r] * 2] === e[t * 2] && e[Cc[r] * 2 + 1] > e[t * 2 + 1]);) Cc[r + 1] = Cc[r], r--;
		Cc[r + 1] = t;
	}
	let r = 0;
	for (let n = 0; n < t; n++) {
		for (; r >= 2 && Tc(e, wc[r - 2], wc[r - 1], Cc[n]) <= 0;) r--;
		wc[r++] = Cc[n];
	}
	let i = r + 1;
	for (let n = t - 2; n >= 0; n--) {
		for (; r >= i && Tc(e, wc[r - 2], wc[r - 1], Cc[n]) <= 0;) r--;
		wc[r++] = Cc[n];
	}
	let a = Math.min(r - 1, 8);
	for (let t = 0; t < a; t++) n[t * 2] = e[wc[t] * 2], n[t * 2 + 1] = e[wc[t] * 2 + 1];
	return a;
}
function Dc(e, t, n, r, i, a) {
	let o = 1e400;
	for (let s = 0; s < t; s++) {
		let c = e[s * 2], l = e[s * 2 + 1], u = (s + 1) % t, d = e[u * 2] - c, f = e[u * 2 + 1] - l, p = i * f - a * d;
		if (Math.abs(p) < 1e-6) continue;
		let m = ((c - n) * f - (l - r) * d) / p, h = ((c - n) * a - (l - r) * i) / p;
		m > 0 && h >= -.001 && h <= 1.001 && m < o && (o = m);
	}
	return Number.isFinite(o) ? o : 0;
}
function Oc(e, t, n, r, i, a) {
	if (a < 3) return !1;
	let o = 1e400, s = -1e400, c = 1e400, l = -1e400;
	for (let e = 0; e < a; e++) {
		let t = i[e * 2], n = i[e * 2 + 1];
		t < o && (o = t), t > s && (s = t), n < c && (c = n), n > l && (l = n);
	}
	if (s <= e || o >= n || l <= t || c >= r) return !1;
	for (let o = 0; o < a; o++) {
		let s = (o + 1) % a, c = i[s * 2 + 1] - i[o * 2 + 1], l = i[o * 2] - i[s * 2], u = 1e400, d = -1e400;
		for (let e = 0; e < a; e++) {
			let t = i[e * 2] * c + i[e * 2 + 1] * l;
			t < u && (u = t), t > d && (d = t);
		}
		let f = e * c + t * l, p = n * c + t * l, m = e * c + r * l, h = n * c + r * l;
		if (Math.max(f, p, m, h) <= u || Math.min(f, p, m, h) >= d) return !1;
	}
	return !0;
}
function kc(e, t, n, r) {
	let i = 0;
	for (let a = 0; a < r; a++) {
		let o = (a + 1) % r, s = (n[o * 2] - n[a * 2]) * (t - n[a * 2 + 1]) - (n[o * 2 + 1] - n[a * 2 + 1]) * (e - n[a * 2]);
		if (s === 0) continue;
		let c = s > 0 ? 1 : -1;
		if (i === 0) i = c;
		else if (c !== i) return !1;
	}
	return !0;
}
function Ac(e, t, n, r, i) {
	let a = 1e400;
	for (let o = 0; o < t; o++) {
		let s = e[o * 2], c = e[o * 2 + 1], l = (o + 1) % t, u = e[l * 2] - s, d = e[l * 2 + 1] - c, f = u * u + d * d, p = f > 0 ? Math.min(Math.max(((n - s) * u + (r - c) * d) / f, 0), 1) : 0, m = s + u * p, h = c + d * p, g = (m - n) * (m - n) + (h - r) * (h - r);
		g < a && (a = g, i[0] = m, i[1] = h, i[2] = o, i[3] = p);
	}
}
function jc(e, t, n, r, i, a, o) {
	let s = 0;
	for (let c = 0; c < t && s < o; c++) {
		let t = c * 5;
		e[t] < i && e[t + 2] > n && e[t + 1] < a && e[t + 3] > r && (s += e[t + 4]);
	}
	return Math.min(s, o);
}
function Mc(e, t, n, r, i, a, o, s) {
	let c = 0, l = 1, u = n - e, d = r - t;
	for (let n = 0; n < 2; n++) {
		let r = n === 0 ? u : d, f = n === 0 ? e : t, p = n === 0 ? i : a, m = n === 0 ? o : s;
		if (Math.abs(r) < 1e-9) {
			if (f <= p || f >= m) return !1;
			continue;
		}
		let h = (p - f) / r, g = (m - f) / r;
		if (h > g) {
			let e = h;
			h = g, g = e;
		}
		if (h > c && (c = h), g < l && (l = g), c >= l) return !1;
	}
	return !0;
}
// src/ui/lib/layout.ts
var Nc = {
	panels: [],
	obstacles: [],
	viewport: {
		width: 0,
		height: 0
	}
};
function Pc() {
	return Nc.panels;
}
// src/sim/geometry.ts
function Fc(e, t, n, r) {
	return Math.hypot(n - e, r - t);
}
function Ic(e, t) {
	return {
		x0: e.x0 - t,
		z0: e.z0 - t,
		x1: e.x1 + t,
		z1: e.z1 + t
	};
}
function Lc(e, t, n, r, i) {
	let a = 0, o = 1, s = n - e, c = r - t;
	if (Math.abs(s) < 1e-12) {
		if (e <= i.x0 || e >= i.x1) return !1;
	} else {
		let t = (i.x0 - e) / s, n = (i.x1 - e) / s;
		if (t > n) {
			let e = t;
			t = n, n = e;
		}
		if (t > a && (a = t), n < o && (o = n), a >= o) return !1;
	}
	if (Math.abs(c) < 1e-12) {
		if (t <= i.z0 || t >= i.z1) return !1;
	} else {
		let e = (i.z0 - t) / c, n = (i.z1 - t) / c;
		if (e > n) {
			let t = e;
			e = n, n = t;
		}
		if (e > a && (a = e), n < o && (o = n), a >= o) return !1;
	}
	return o - a > 1e-9;
}
function Rc(e, t, n, r) {
	if (e <= n.x0 || e >= n.x1 || t <= n.z0 || t >= n.z1) return !1;
	let i = e - n.x0, a = n.x1 - e, o = t - n.z0, s = n.z1 - t, c = Math.min(i, a, o, s);
	return r[0] = e, r[1] = t, c === i ? r[0] = n.x0 : c === a ? r[0] = n.x1 : r[1] = c === o ? n.z0 : n.z1, !0;
}
function zc(e) {
	let t = 0;
	for (let n = 0; n < e.length - 1; n++) t += Fc(e[n][0], e[n][1], e[n + 1][0], e[n + 1][1]);
	return t;
}
function Bc(e, t) {
	if (t <= 0 || e.length === 1) return [e[0][0], e[0][1]];
	let n = t;
	for (let t = 0; t < e.length - 1; t++) {
		let r = e[t], i = e[t + 1], a = Fc(r[0], r[1], i[0], i[1]);
		if (n <= a && a > 0) return [r[0] + (i[0] - r[0]) * n / a, r[1] + (i[1] - r[1]) * n / a];
		n -= a;
	}
	let r = e[e.length - 1];
	return [r[0], r[1]];
}
function Vc(e, t) {
	let n = zc(e), r = [];
	for (let i = 0; i <= n + 1e-6; i += t) r.push(Bc(e, i));
	return r;
}
// src/sim/params.ts
var Hc = {
	bodyRadiusM: .22,
	clearanceM: .4,
	separationRadiusM: .72,
	separationGain: 1.25,
	keepApartM: .5,
	squeezeApartM: .3,
	closeEnoughM: .9,
	giveWayAfterS: 10,
	stepAsideM: .1,
	senseRadiusM: 1.2,
	weidmannGamma: 1.913,
	weidmannRhoMax: 5.4,
	minSpeedShare: .18,
	squeezeShare: .3,
	accelTauS: .35,
	waypointReachM: .45,
	arriveM: .12,
	directMaxM: 6.5,
	stuckAfterS: 3,
	slipForS: 2.5,
	slipSpeedShare: .65,
	stationarySpeed: .4,
	stationaryTauS: 2.5
}, Uc = .72, Wc = 1.6, Gc = pt.D.rect, Kc = Gc.z1 + .1, qc = .06;
function Jc(e) {
	let [t, n] = e[0], r = e[e.length - 1], i = r[1] >= n, a = i ? Math.min(r[1], Kc - .15) : Math.max(r[1], Gc.z0 + .2);
	return [[[t - Uc, a], [t - Uc, n - (i ? .4 : -.4)]]];
}
function Yc(e) {
	let t = [];
	for (let [n] of e) (t.length === 0 || Math.abs(t[t.length - 1] - n) > .05) && t.push(n);
	if (t.length < 4) return Jc(e);
	let n = -1e400, r = 1e400;
	for (let [, t] of e.slice(1)) n = Math.max(n, t), r = Math.min(r, t);
	let i = Math.abs(t[0] - t[1]) / 2, a = Math.sign(t[1] - t[0]), o = (e) => t[e] + a * i, s = Math.min(n + i, Kc), c = t.length - 1;
	return [
		[
			[o(0), n - i],
			[o(0), r - i],
			[o(2), r - i],
			[o(2), n - i]
		],
		[
			[t[0] - a * i, n - i],
			[t[0] - a * i, s],
			[o(c), s],
			[o(c), r]
		],
		[[o(1), s], [o(1), r + i]]
	];
}
function Xc(e) {
	let t = [], n = (e, n) => {
		t.some((t) => Math.hypot(t[0] - e, t[1] - n) < .06) || t.push([e, n]);
	};
	for (let t of e) {
		n(t[0][0], t[0][1]);
		for (let e = 1; e < t.length; e++) {
			let [r, i] = t[e - 1], [a, o] = t[e], s = Math.max(1, Math.ceil(Math.hypot(a - r, o - i) / Wc));
			for (let e = 1; e <= s; e++) n(r + (a - r) * e / s, i + (o - i) * e / s);
		}
	}
	return t;
}
function Zc(e) {
	let t = [];
	for (let n of e) for (let e = 1; e < n.length; e++) {
		let [r, i] = n[e - 1], [a, o] = n[e];
		t.push({
			x0: Math.min(r, a) - qc,
			z0: Math.min(i, o) - qc,
			x1: Math.max(r, a) + qc,
			z1: Math.max(i, o) + qc
		});
	}
	return t;
}
function Qc(e) {
	return {
		chains: e,
		posts: Xc(e),
		rects: Zc(e)
	};
}
var $c = {
	line: Qc(Jc(Ct)),
	serpentine: Qc(Yc(wt))
};
function el(e) {
	return $c[e];
}
// src/sim/nav.ts
var tl = 1e-4, nl = .15, rl = 1e-6;
function il(e) {
	return {
		x0: e[0] - nl,
		z0: e[1] - nl,
		x1: e[0] + nl,
		z1: e[1] + nl
	};
}
var al = [
	...ht.map((e) => ({
		x0: e.x - e.w / 2,
		z0: e.z - e.d / 2,
		x1: e.x + e.w / 2,
		z1: e.z + e.d / 2
	})),
	{
		x0: bt[0].x - xt.w / 2,
		x1: bt[0].x + xt.w / 2,
		z0: Math.min(...bt.map((e) => e.z)) - xt.d / 2,
		z1: Math.max(...bt.map((e) => e.z)) + xt.d / 2
	},
	{
		x0: gt.firstX,
		x1: gt.firstX + gt.w * 8,
		z0: I.z0,
		z1: gt.z0 + gt.d
	},
	il(Et),
	il(yt),
	il(Tt),
	il(Dt)
], ol = Ic(I, -Hc.bodyRadiusM);
function sl(e, t, n) {
	return e > n.x0 + tl && e < n.x1 - tl && t > n.z0 + tl && t < n.z1 - tl;
}
function cl(e, t) {
	let n = 0, r = e[0], i = e[1];
	for (let e of t) n += Fc(r, i, e[0], e[1]), r = e[0], i = e[1];
	return n;
}
var ll = Object.keys(kt), Q = ll.length, ul = new Map(ll.map((e, t) => [e, t])), dl = ll.map((e) => kt[e]);
function fl(e) {
	let t = ul.get(e);
	if (t === void 0) throw Error(`unknown nav node: ${e}`);
	return t;
}
function pl(e) {
	let t = [...al, ...e], n = t.map((e) => Ic(e, Hc.bodyRadiusM)), r = t.map((e) => Ic(e, Hc.clearanceM)), i = n.map((e) => Ic(e, -1e-4)), a = r.map((e) => Ic(e, -1e-4));
	function o(e, o, s, c) {
		let l = e < s ? e : s, u = e < s ? s : e, d = o < c ? o : c, f = o < c ? c : o;
		for (let p = 0; p < t.length; p++) {
			let t = r[p];
			if (!(u <= t.x0 || l >= t.x1 || f <= t.z0 || d >= t.z1)) {
				if (sl(e, o, t) || sl(s, c, t)) {
					let t = n[p];
					if (sl(e, o, t) || sl(s, c, t)) continue;
					if (Lc(e, o, s, c, i[p])) return !1;
				} else if (Lc(e, o, s, c, a[p])) return !1;
			}
		}
		return !0;
	}
	function s(e, t, r) {
		let i = e, a = t;
		for (let e = 0; e < n.length; e++) Rc(i, a, n[e], r) && (i = r[0], a = r[1]);
		r[0] = Math.min(ol.x1, Math.max(ol.x0, i)), r[1] = Math.min(ol.z1, Math.max(ol.z0, a));
	}
	function c(e, t) {
		for (let n = 0; n < r.length; n++) if (sl(e, t, r[n])) return !0;
		return !1;
	}
	function l(e, t) {
		for (let r = 0; r < n.length; r++) if (sl(e, t, n[r])) return !0;
		return !1;
	}
	function u(t, n, r, i) {
		for (let a of e) if (Lc(t, n, r, i, a)) return !0;
		return !1;
	}
	let d = [], f = [];
	for (let e = 0; e < r.length; e++) {
		let t = r[e];
		for (let [n, i] of [
			[t.x0, t.z0],
			[t.x1, t.z0],
			[t.x1, t.z1],
			[t.x0, t.z1]
		]) n < ol.x0 || n > ol.x1 || i < ol.z0 || i > ol.z1 || r.some((t, r) => r !== e && sl(n, i, t)) || (d.push(n), f.push(i));
	}
	let p = d.length, m = new Float64Array(p * p).fill(1e400), h = new Int16Array(p * p).fill(-1);
	for (let e = 0; e < p; e++) {
		m[e * p + e] = 0, h[e * p + e] = e;
		for (let t = e + 1; t < p; t++) {
			if (!o(d[e], f[e], d[t], f[t])) continue;
			let n = Fc(d[e], f[e], d[t], f[t]);
			m[e * p + t] = n, m[t * p + e] = n, h[e * p + t] = t, h[t * p + e] = e;
		}
	}
	for (let e = 0; e < p; e++) for (let t = 0; t < p; t++) {
		let n = m[t * p + e];
		if (n !== 1e400) for (let r = 0; r < p; r++) {
			let i = n + m[e * p + r];
			i < m[t * p + r] - 1e-12 && (m[t * p + r] = i, h[t * p + r] = h[t * p + e]);
		}
	}
	let g = new Int16Array(p), _ = new Int16Array(p), v = new Float64Array(p), y = new Float64Array(p);
	function b(e, t, n, r) {
		let i = 0;
		for (let a = 0; a < p; a++) o(e, t, d[a], f[a]) && (n[i] = a, r[i] = Fc(e, t, d[a], f[a]), i++);
		return i;
	}
	function x(e, t, n = !1) {
		if (o(e[0], e[1], t[0], t[1])) return [[t[0], t[1]]];
		let r = b(e[0], e[1], g, v), i = b(t[0], t[1], _, y), a = 1e400, s = -1, c = -1;
		for (let e = 0; e < r; e++) for (let t = 0; t < i; t++) {
			let r = v[e] + m[g[e] * p + _[t]] + y[t];
			(n ? r <= a + rl : r < a - rl) && (a = Math.min(a, r), s = g[e], c = _[t]);
		}
		if (s < 0) return [[t[0], t[1]]];
		let l = [[d[s], f[s]]], u = s;
		for (; u !== c;) u = h[u * p + c], l.push([d[u], f[u]]);
		return l.push([t[0], t[1]]), l;
	}
	let S = /* @__PURE__ */ new Map(), C = new Float64Array(Q * Q).fill(1e400), w = new Int16Array(Q * Q).fill(-1);
	for (let e = 0; e < Q; e++) C[e * Q + e] = 0, w[e * Q + e] = e;
	for (let [e, t] of At) {
		let n = ul.get(e), r = ul.get(t);
		if (n === void 0 || r === void 0) throw Error(`nav edge names an unknown node: ${e} to ${t}`);
		let i = x(dl[n], dl[r]), a = x(dl[r], dl[n], !0);
		S.set(n * Q + r, i), S.set(r * Q + n, a), C[n * Q + r] = cl(dl[n], i), C[r * Q + n] = cl(dl[r], a), w[n * Q + r] = r, w[r * Q + n] = n;
	}
	for (let e = 0; e < Q; e++) for (let t = 0; t < Q; t++) {
		let n = C[t * Q + e];
		if (n !== 1e400) for (let r = 0; r < Q; r++) {
			let i = n + C[e * Q + r];
			i < C[t * Q + r] - 1e-12 && (C[t * Q + r] = i, w[t * Q + r] = w[t * Q + e]);
		}
	}
	function T(e, t) {
		let n = fl(e), r = fl(t);
		if (w[n * Q + r] < 0) return [];
		let i = [ll[n]];
		for (; n !== r;) n = w[n * Q + r], i.push(ll[n]);
		return i;
	}
	function E(e, t) {
		return C[fl(e) * Q + fl(t)];
	}
	let D = new Float64Array(Q), O = new Float64Array(Q);
	function k(e, t) {
		let n = !1;
		for (let r = 0; r < Q; r++) o(e[0], e[1], dl[r][0], dl[r][1]) ? (t[r] = Fc(e[0], e[1], dl[r][0], dl[r][1]), n = !0) : t[r] = 1e400;
		return n;
	}
	function A(e, t) {
		if (Fc(e[0], e[1], t[0], t[1]) <= Hc.directMaxM || !k(e, D) || !k(t, O)) return x(e, t);
		let n = 1e400, r = -1, i = -1;
		for (let e = 0; e < Q; e++) if (D[e] !== 1e400) for (let t = 0; t < Q; t++) {
			let a = D[e] + C[e * Q + t] + O[t];
			a < n && (n = a, r = e, i = t);
		}
		if (r < 0) return x(e, t);
		let a = [[dl[r][0], dl[r][1]]], s = r;
		for (; s !== i;) {
			let e = w[s * Q + i];
			for (let t of S.get(s * Q + e) ?? []) a.push([t[0], t[1]]);
			s = e;
		}
		a.push([t[0], t[1]]);
		for (let t = 0; t < 2 && a.length >= 2 && o(e[0], e[1], a[1][0], a[1][1]); t++) a.shift();
		for (let n = 0; n < 2 && a.length >= 2; n++) {
			let n = a.length >= 3 ? a[a.length - 3] : e;
			if (!o(n[0], n[1], t[0], t[1])) break;
			a.splice(a.length - 2, 1);
		}
		return a;
	}
	return {
		clearBetween: o,
		resolveFixtures: s,
		insideFixtureClearance: c,
		insideFixtureBody: l,
		crossesRope: u,
		detour: x,
		route: A,
		navPath: T,
		navDistance: E
	};
}
pl([]);
var ml = {
	line: pl(el("line").rects),
	serpentine: pl(el("serpentine").rects)
};
function hl(e) {
	return ml[e];
}
// src/sim/crowd.ts
var gl = 1.25, _l = Math.ceil((I.x1 - I.x0) / gl), vl = Math.ceil((I.z1 - I.z0) / gl);
new Int16Array(_l * vl);
var yl = 512;
new Float64Array(yl), new Float64Array(yl), new Uint8Array(yl), new Uint8Array(yl), new Float64Array(yl), new Uint8Array(yl), new Int16Array(yl), Hc.senseRadiusM * Hc.senseRadiusM, Hc.separationRadiusM * Hc.separationRadiusM, hl("line"), Math.PI * Hc.senseRadiusM * Hc.senseRadiusM, Ct[0][0], Vc(vt, St);
var bl = Ct[Ct.length - 1], xl = [
	...Ct,
	[bl[0] - St, bl[1]],
	[bl[0] - St, L.z0 + .1]
];
Vc(xl, St), Vc(wt, St), zc(xl);
var Sl = wt[wt.length - 1], Cl = wt[wt.length - 2], wl = .55;
(() => {
	let e = Sl[0] - Cl[0], t = Sl[1] - Cl[1], n = Math.hypot(e, t) || 1;
	return [Sl[0] + e / n * wl, Sl[1] + t / n * wl];
})(), (kt.cLaneE[0] + kt.cLaneW[0]) / 2, kt.cLaneE[1] + 1.5;
// src/sim/types.ts
var Tl = [
	"entering",
	"browsing",
	"toFitting",
	"fitQueue",
	"fitting",
	"toCheckout",
	"payQueue",
	"paying",
	"exiting"
];
Tl.indexOf("browsing"), Tl.indexOf("fitQueue"), Tl.indexOf("payQueue"), Tl.indexOf("paying"), Tl.indexOf("exiting");
// src/scene/live/traffic.ts
var El = {
	none: 0,
	dead: .4,
	wall: .5,
	cubicle: .6,
	zone: 1,
	door: 1.5,
	path: 1.6,
	walkway: 2
}, Dl = .5, Ol = 3, kl = I.x0 - Ol, Al = I.z0 - Ol, jl = Math.round((I.x1 - I.x0 + 6) / Dl), Ml = Math.round((I.z1 - I.z0 + 6) / Dl), Nl = .9, Pl = .8, Fl = .6, Il = 2.2;
function Ll(e, t, n) {
	return t >= e.x0 && t <= e.x1 && n >= e.z0 && n <= e.z1;
}
function Rl(e) {
	return e >= dt.x0 - Fl && e <= dt.x1 + Fl || e >= ft.x0 - Fl && e <= ft.x1 + Fl;
}
function zl(e, t, n, r, i, a) {
	let o = i - n, s = a - r, c = o * o + s * s, l = c > 0 ? Math.min(Math.max(((e - n) * o + (t - r) * s) / c, 0), 1) : 0;
	return Math.hypot(e - n - o * l, t - r - s * l);
}
function Bl(e, t) {
	if (!Ll(I, e, t)) return t > I.z1 && t < I.z1 + Il && Rl(e) ? El.door : El.none;
	if (Ll(L, e, t) || t > L.z1 && Rl(e)) return El.walkway;
	let n = El.dead;
	(e < I.x0 + Nl || e > I.x1 - Nl || t < I.z0 + Nl) && (n = El.wall), (Ll(pt.A.rect, e, t) || Ll(pt.B.rect, e, t) || Ll(pt.D.rect, e, t)) && (n = El.zone), Ll(pt.C.rect, e, t) && (n = t < gt.z0 + gt.d ? El.cubicle : El.zone);
	for (let [r, i] of At) {
		let a = kt[r], o = kt[i];
		if (zl(e, t, a[0], a[1], o[0], o[1]) < Pl) return Math.max(n, El.path);
	}
	return n;
}
var Vl = new Float32Array(jl * Ml);
for (let e = 0; e < Ml; e++) for (let t = 0; t < jl; t++) Vl[e * jl + t] = Bl(kl + (t + .5) * Dl, Al + (e + .5) * Dl);
function Hl(e, t) {
	let n = Math.floor((e - kl) / Dl), r = Math.floor((t - Al) / Dl);
	return n < 0 || n >= jl || r < 0 || r >= Ml ? El.none : Vl[r * jl + n];
}
// src/scene/live/gaugeObstacles.ts
var Ul = [
	[
		Et[0] - .68,
		Et[0] + .68,
		Et[1] - .36,
		Et[1] + .36,
		0,
		2.64
	],
	[
		Tt[0] - .48,
		Tt[0] + .48,
		Tt[1] - .16,
		Tt[1] + .16,
		0,
		_s.standTopY + .64
	],
	[
		yt[0] - .34,
		yt[0] + .34,
		yt[1] - .34,
		yt[1] + .34,
		0,
		_s.standTopY + .78
	],
	[
		$a.x - .66,
		$a.x + .66,
		$a.z - .3,
		$a.z + .3,
		0,
		$a.centreY + $a.height / 2 + .02
	],
	[
		Z.x - Z.width / 2 - .1,
		Z.x + Z.width / 2 + .1,
		Z.z - .1,
		Z.z + .1,
		Z.centreY - Z.height / 2 - .05,
		Z.centreY + Z.height / 2 + .1
	]
], Wl = 1.78, Gl = .34, Kl = 264, ql = 480, Jl = 16, Yl = 4, Xl = 5, Zl = 1.15, Ql = 60;
function $l(e) {
	return e.people === void 0 ? null : e;
}
function eu() {
	return {
		props: new Float32Array(Ul.length * 4),
		propN: 0,
		people: new Float32Array(Kl * 4),
		peopleN: 0,
		soft: /* @__PURE__ */ new Float32Array(480),
		softN: 0,
		route: new Float32Array(ql * 2),
		routeN: 0,
		tags: new Float32Array(Jl * 4),
		tagN: 0,
		lengthTag: -1,
		floor: /* @__PURE__ */ new Float32Array(16),
		floorN: 0,
		floorAt: -1e400,
		clip: /* @__PURE__ */ new Float64Array(16),
		toFloor: /* @__PURE__ */ new Float64Array(9),
		floorOk: !1,
		width: 1,
		height: 1,
		seenX: /* @__PURE__ */ new Float32Array(256),
		seenZ: /* @__PURE__ */ new Float32Array(256),
		seenN: 0
	};
}
eu(), eu(), new me();
var tu = {
	x: 0,
	y: 0,
	ok: !1
}, nu = {
	x: 0,
	z: 0,
	ok: !1
};
function ru(e, t, n, r) {
	let i = e.clip, a = i[3] * t + i[7] * n + i[11] * r + i[15], o = i[2] * t + i[6] * n + i[10] * r + i[14];
	tu.ok = a > 1e-6 && o > -a && o < a;
	let s = 1 / (Math.abs(a) > 1e-6 ? a : 1e-6);
	return tu.x = ((i[0] * t + i[4] * n + i[8] * r + i[12]) * s * .5 + .5) * e.width, tu.y = (-(i[1] * t + i[5] * n + i[9] * r + i[13]) * s * .5 + .5) * e.height, tu;
}
function iu(e, t, n) {
	let r = e.toFloor, i = r[6] * t + r[7] * n + r[8];
	if (!e.floorOk || Math.abs(i) < 1e-9) {
		nu.ok = !1;
		return;
	}
	nu.x = (r[0] * t + r[1] * n + r[2]) / i, nu.z = (r[3] * t + r[4] * n + r[5]) / i;
	let a = e.clip;
	nu.ok = a[3] * nu.x + a[11] * nu.z + a[15] > 1e-6;
}
Ct[0][0], L.z1;
function au(e, t, n, r, i, a, o, s = -1) {
	let c = 0;
	for (let l = 0; l < t; l++) {
		if (l === s) continue;
		let t = l * 4;
		e[t] < i + o && e[t + 2] > n - o && e[t + 1] < a + o && e[t + 3] > r - o && c++;
	}
	return c;
}
function ou(e, t, n, r, i, a) {
	for (let o = 0; o < e.routeN; o++) {
		let s = e.route[o * 2], c = e.route[o * 2 + 1];
		if (s > t - a && s < r + a && c > n - a && c < i + a) return !0;
	}
	return !1;
}
function su(e, t, n, r, i, a) {
	let o = r - t, s = i - n, c = Math.max(o * o + s * s, 1e-6);
	for (let r = 0; r < e.routeN; r++) {
		let i = e.route[r * 2], l = e.route[r * 2 + 1], u = Math.min(Math.max(((i - t) * o + (l - n) * s) / c, 0), 1);
		if (Math.hypot(i - t - o * u, l - n - s * u) < a) return !0;
	}
	return !1;
}
function cu(e, t, n, r, i) {
	if (!e.floorOk) return 0;
	let a = Ql;
	iu(e, (t + r) / 2, i), nu.ok && (ru(e, nu.x, Wl, nu.z), tu.ok && (a = Math.min(Math.max(i - tu.y, 8), 600))), a *= Zl;
	let o = a * Gl / 2, s = t - o, c = r + o, l = i + a, u = 0;
	for (let t = 0; t < Xl; t++) {
		let r = n + (l - n) * t / 4;
		for (let t = 0; t < Yl; t++) iu(e, s + (c - s) * t / 3, r), nu.ok && (u += Hl(nu.x, nu.z));
	}
	return u / 20;
}
// src/scene/live/gaugePlace.ts
var lu = 10, uu = 5, du = 6, fu = 6, pu = 12, mu = 6, hu = 6, gu = -2, _u = 250, vu = .35, yu = .45, bu = 10, xu = 7, Su = 24, Cu = 13, wu = .3, Tu = 1.5, Eu = 80, Du = [
	0,
	1,
	-1,
	2,
	-2
], Ou = 46, ku = 5, Au = 6, ju = 8, Mu = 70, Nu = 90, Pu = 7, Fu = 500, Iu = 60, Lu = 40, Ru = 5e3, zu = 700, Bu = 40, Vu = 12, Hu = 1, Uu = 1e5, Wu = .45, Gu = 8, Ku = [
	1,
	Math.SQRT1_2,
	0,
	-Math.SQRT1_2,
	-1,
	-Math.SQRT1_2,
	0,
	Math.SQRT1_2
], qu = [
	0,
	-Math.SQRT1_2,
	-1,
	-Math.SQRT1_2,
	0,
	Math.SQRT1_2,
	1,
	Math.SQRT1_2
], Ju = [
	0,
	14,
	-14,
	28,
	-28,
	42,
	-42,
	58,
	-58,
	76,
	-76
], Yu = 5, Xu = [];
function Zu(e) {
	let t = Xu.findIndex((e) => e.free);
	return t >= 0 ? (Xu[t].free = !1, Xu[t].name = e, t) : Xu.push({
		name: e,
		left: 0,
		top: 0,
		right: 0,
		bottom: 0,
		at: -1e400,
		poly: /* @__PURE__ */ new Float32Array(16),
		polyN: 0,
		polyAt: -1e400,
		priority: 1,
		guarded: !1,
		obstacles: null,
		free: !1
	}) - 1;
}
function Qu(e, t, n) {
	return n < t ? t : Math.min(Math.max(e, t), n);
}
var $u = new F(), ed = /* @__PURE__ */ new Float32Array(16), td = /* @__PURE__ */ new Float32Array(4);
function nd(e, t, n, r, i, a) {
	let o = 0;
	for (let s = 0; s < 3; s++) for (let c = 0; c < 3; c++) {
		let l = e + n * (c + .5) / 3, u = t + r * (s + .5) / 3;
		for (let e = 0; e < Xu.length; e++) {
			let t = Xu[e];
			if (!(e === i || t.free || a - t.polyAt > _u) && kc(l, u, t.poly, t.polyN)) {
				o++;
				break;
			}
		}
	}
	return o / 9;
}
var rd = {
	cost: 0,
	left: 0,
	top: 0,
	covered: 0,
	open: 0,
	clamped: !1
};
function id(e, t, n) {
	let r = 0, i = 0, a = null, o = () => {
		r = a ? a.offsetWidth : 0, i = a ? a.offsetHeight : 0;
	}, s = typeof ResizeObserver > "u" ? null : new ResizeObserver(o), c = !1, l = !1, u = -1, d = 0, f = 0, p = 0, m = !1, h = 0, g = 0, _ = 0, v = 0, y = 1, b = 0, x = "", S = 0, C = -1, w = null, { rect: T, height: E, sides: D } = t, O = E > 0 ? 8 : 4, k = (e, t) => {
		t !== c && (c = t, e.dataset.away = t ? "1" : "0");
	}, A = (e, t, n, a, o, s, c) => {
		let l = Ku[e], u = qu[e], d = o - u * t * Ou, f = s + l * t * Ou;
		if (t !== 0 && !kc(d, f, n, a)) return -1;
		let p = Dc(n, a, d, f, l, u), m = Math.max(Math.abs(l), Math.abs(u));
		for (let e = 0; e < xu; e++) {
			let t = p + c + e * bu, o = d + l * t + l / m * r / 2 - r / 2, s = f + u * t + u / m * i / 2 - i / 2;
			if (!Oc(o - mu, s - mu, o + r + mu, s + i + mu, n, a)) return t;
		}
		return -1;
	}, ee = (e, t, a, o, s, c, l, d, f, p, m) => {
		let h = Ku[e], g = qu[e], _ = Math.max(Math.abs(h), Math.abs(g)), v = l - g * t * Ou + h * a + h / _ * r / 2 - r / 2, y = d + h * t * Ou + g * a + g / _ * i / 2 - i / 2, b = D[e] + Math.abs(t) * ku + o * wu, x = Qu(v, 20, f.width - 20 - r), S = Qu(y, 20, f.height - 20 - i), w = Math.abs(x - v) + Math.abs(S - y);
		if (rd.clamped = w > 0, w > 0) {
			if (Oc(x - mu, S - mu, x + r + mu, S + i + mu, s, c)) return !1;
			b += w * Tu, v = x, y = S;
		}
		let T = v + r, E = y + i, O = Pc();
		for (let e = 0; e < O.length; e++) {
			let t = O[e];
			if (v < t.right + lu && T > t.left - lu && y < t.bottom + lu && E > t.top - lu) return !1;
		}
		let k = Xu[C];
		for (let e = 0; e < Xu.length; e++) {
			let t = Xu[e];
			if (!(e === C || t.free) && (t.guarded && m - t.polyAt <= _u && Oc(v - mu, y - mu, T + mu, E + mu, t.poly, t.polyN) || !(m - t.at > _u) && !(t.priority > k.priority || t.priority === k.priority && e > C) && v < t.right + du && T > t.left - du && y < t.bottom + du && E > t.top - du)) return !1;
		}
		let A = n.neighbour();
		if (A !== null && m - A.floorAt <= _u && Oc(v, y, T, E, A.floor, A.floorN)) return !1;
		let ee = $l(p);
		if (ee !== null && (au(ee.tags, ee.tagN, v, y, T, E, fu) > 0 || ou(ee, v, y, T, E, pu))) return !1;
		Ac(s, c, v + r / 2, y + i / 2, td);
		for (let e = 0; e < p.propN; e++) {
			let t = e * 4, n = p.props[t] - uu, a = p.props[t + 1] - uu, o = p.props[t + 2] + uu, s = p.props[t + 3] + uu;
			if (v < o && T > n && y < s && E > a || Mc(v + r / 2, y + i / 2, td[0], td[1], n, a, o, s)) return !1;
		}
		let te = j(e, t, o), ne = ee === null ? 0 : au(ee.people, ee.peopleN, v, y, T, E, te === u ? gu : hu);
		ne > 0 && (b += Fu + ne * Iu);
		let re = ee === null ? 0 : cu(ee, v, y, T, E);
		return b += re * Mu, ee !== null && su(ee, v + r / 2, y + i / 2, td[0], td[1], Pu) && (b += Nu), b += nd(v, y, r, i, C, m) * Eu, b += jc(p.soft, p.softN, v, y, T, E, ju) * Au, rd.cost = b, rd.left = v, rd.top = y, rd.covered = ne, rd.open = re, !0;
	}, j = (e, t, n) => (e * Du.length + Du.indexOf(t)) * Cu + Math.round(n / Su);
	return {
		place: (t, D, j) => {
			w === null && (C = Zu(n.name ?? "pin"), w = Xu[C]);
			let te = n.obstacles();
			w.priority = n.priority(), w.guarded = n.guarded(), w.obstacles = te;
			let ne = performance.now(), re = Math.min((ne - b) / 1e3, .1);
			b = ne;
			let ie = !1;
			for (let e = 0; e < O; e++) $u.set(e & 1 ? T.x1 : T.x0, e & 4 ? E : 0, e & 2 ? T.z1 : T.z0), t.parent && $u.applyMatrix4(t.parent.matrixWorld), $u.project(D), ($u.z > 1 || $u.z < -1) && (ie = !0), ed[e * 2] = ($u.x * .5 + .5) * j.width, ed[e * 2 + 1] = (-$u.y * .5 + .5) * j.height;
			let M = Ec(ed, O, w.poly);
			w.polyN = M, w.polyAt = ne;
			let ae = w.poly, oe = 0, se = 0, ce = 1e400, le = -1e400, ue = 1e400, de = -1e400;
			for (let e = 0; e < M; e++) {
				let t = ae[e * 2], n = ae[e * 2 + 1];
				oe += t / M, se += n / M, t < ce && (ce = t), t > le && (le = t), n < ue && (ue = n), n > de && (de = n);
			}
			let fe = [Math.round(oe), Math.round(se)], pe = e.root;
			if (!pe) return fe;
			pe !== a && (s?.disconnect(), a = pe, s?.observe(pe), o());
			let me = n.motion();
			if (r === 0 || me === "travel") return m = r > 0 && (u >= 0 || m), w.at = -1e400, u = -1, m ? [w.left, w.top] : fe;
			m = !1;
			let N = Math.max(Math.min(le, j.width) - Math.max(ce, 0), 0) * Math.max(Math.min(de, j.height) - Math.max(ue, 0), 0) / Math.max((le - ce) * (de - ue), 1);
			if (l = ie || M < 3 || N < (l ? yu : vu), l) return k(pe, !0), w.at = -1e400, u = -1, fe;
			let he = n.leadPx(), ge = -1, _e = 1e400, P = 0, ve = 0, ye = 0, be = !1, xe = 1e400, Se = 0, Ce = 0, we = 0;
			if (u >= 0) {
				let e = u % Cu, t = (u - e) / Cu, n = t / Du.length | 0, r = Du[t % Du.length], i = A(n, r, ae, M, oe, se, he);
				be = i >= 0 && ee(n, r, i + e * Su, e * Su, ae, M, oe, se, j, te, ne), be && (xe = rd.cost, Se = rd.left, Ce = rd.top, we = rd.covered, ge = u, _e = rd.cost - Lu, P = rd.left, ve = rd.top, ye = rd.covered);
			}
			let Te = ne < f;
			p++;
			let Ee = me === "rest" && ne - d > Ru;
			if (be ? Te || Ee && (ye > 0 || xe > Hu && p % Bu === 0) : u >= 0 || Te || !c || p % Vu === 0) for (let e = 0; e < Gu; e++) for (let t = 0; t < Du.length; t++) {
				let n = A(e, Du[t], ae, M, oe, se, he);
				if (!(n < 0)) for (let r = 0; r < Cu; r++) {
					let i = (e * Du.length + t) * Cu + r;
					if (i !== u) {
						if (!ee(e, Du[t], n + r * Su, r * Su, ae, M, oe, se, j, te, ne)) {
							if (rd.clamped) break;
						} else if (rd.cost < _e && (_e = rd.cost, ge = i, P = rd.left, ve = rd.top, ye = rd.covered), rd.open === 0 && rd.covered === 0 || rd.clamped) break;
					}
				}
			}
			let De = n.insists?.() ?? !1;
			if (be && ge !== u && ye > 0 && !De && (ge = u, P = Se, ve = Ce, ye = we), ge < 0 || _e >= Uu || ge !== u && ye > 0 && !De) return k(pe, !0), w.at = -1e400, u = -1, fe;
			k(pe, !1);
			let Oe = P + r / 2 - oe, ke = ve + i / 2 - se;
			ge !== u && (y = u < 0 || Te ? 1 : 0, _ = h, v = g, u = ge, d = ne), y < 1 && (y = Math.min(y + re / Wu, 1));
			let Ae = y * y * y * (y * (y * 6 - 15) + 10);
			h = _ + (Oe - _) * Ae, g = v + (ke - v) * Ae;
			let je = Math.round(oe + h - r / 2), Me = Math.round(se + g - i / 2);
			if (w.at = ne, w.left = je, w.top = Me, w.right = je + r, w.bottom = Me + i, e.lead) {
				Ac(ae, M, je + r / 2, Me + i / 2, td);
				let t = td[2], n = (t + 1) % M, a = ae[n * 2] - ae[t * 2], o = ae[n * 2 + 1] - ae[t * 2 + 1], s = Math.max(Math.hypot(a, o), 1), c = td[0], l = td[1], u = $l(te);
				for (let e = -1; e < Ju.length; e++) {
					if (e >= 0 && Ju[e] === S) continue;
					let n = e < 0 ? S : Ju[e], r = Qu(td[3] + n / s, .04, .96), i = ae[t * 2] + a * r, d = ae[t * 2 + 1] + o * r;
					if (!(u !== null && au(u.people, u.peopleN, i - Yu, d - Yu, i + Yu, d + Yu, 0) > 0) && !(u !== null && ou(u, i - Yu, d - Yu, i + Yu, d + Yu, 3))) {
						c = i, l = d, S = n;
						break;
					}
				}
				let d = i / 2, f = Qu(c, je + d, je + r - d), p = Me + d, m = Math.hypot(c - f, l - p), h = Math.max(Math.round(m - d), 0), g = Math.round(f + (c - f) / Math.max(m, .001) * d) - je - 1, _ = Math.round(p + (l - p) / Math.max(m, .001) * d) - Me - 1, v = Math.round(Math.atan2(l - p, c - f) * 1800 / Math.PI) / 10, y = `${g},${_},${h},${v}`;
				y !== x && (x = y, e.lead.style.transform = `translate(${g}px,${_}px) rotate(${v}deg)`, e.lead.style.width = `${h}px`);
			}
			return [je, Me];
		},
		release: () => {
			s?.disconnect(), a = null, w !== null && (w.at = -1e400, w.polyAt = -1e400, w.free = !0, w = null, C = -1);
		},
		reset: () => {
			u = -1, f = performance.now() + zu;
		}
	};
}
// src/kit/pin.ts
var ad = 1.78, od = .34, sd = 512, cd = 48, ld = 5, ud = [
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	0
], dd = {
	...zt,
	uncertain: V.uncertain
}, fd = 900, pd = new F(), md = class {
	anchorParent;
	wake;
	layer;
	pins = /* @__PURE__ */ new Set();
	obstacles = {
		props: /* @__PURE__ */ new Float32Array(192),
		propN: 0,
		soft: /* @__PURE__ */ new Float32Array(5),
		softN: 0,
		floor: /* @__PURE__ */ new Float32Array(16),
		floorN: 0,
		floorAt: -1e400,
		people: new Float32Array(sd * 4),
		peopleN: 0,
		route: /* @__PURE__ */ new Float32Array(2),
		routeN: 0,
		tags: /* @__PURE__ */ new Float32Array(4),
		tagN: 0,
		clip: /* @__PURE__ */ new Float64Array(16),
		toFloor: /* @__PURE__ */ new Float64Array(9),
		floorOk: !1,
		width: 1,
		height: 1,
		seenX: /* @__PURE__ */ new Float32Array(1),
		seenZ: /* @__PURE__ */ new Float32Array(1),
		seenN: 0
	};
	motion = "rest";
	made = 0;
	seatingUntil = 0;
	sizes;
	constructor(e, t, n) {
		this.anchorParent = t, this.wake = n;
		let r = e.parentElement;
		if (!r) throw Error("OmniFlow world: the canvas must be in the document before createWorld is called");
		getComputedStyle(r).position === "static" && (r.style.position = "relative");
		let i = document.createElement("div");
		i.dataset.omniflow = "pins";
		let a = i.style;
		a.position = "absolute", a.left = "0", a.top = "0", a.width = "100%", a.height = "100%", a.overflow = "hidden", a.pointerEvents = "none", e.insertAdjacentElement("afterend", i), this.layer = i, this.sizes = typeof ResizeObserver > "u" ? null : new ResizeObserver(() => this.wake()), this.fit(e);
	}
	fit(e) {
		let t = this.layer.style;
		t.left = `${e.offsetLeft}px`, t.top = `${e.offsetTop}px`, t.width = `${e.clientWidth}px`, t.height = `${e.clientHeight}px`;
	}
	nudge() {
		if (this.pins.size !== 0) {
			for (let e of this.pins) e.reset();
			this.seatingUntil = performance.now() + fd, this.wake();
		}
	}
	get count() {
		return this.pins.size;
	}
	get shown() {
		let e = 0;
		for (let t of this.pins) t.shown && e++;
		return e;
	}
	create(e, t, n = {}) {
		let r = n.radius ?? .45, i = n.rect ? { ...n.rect } : {
			x0: t[0] - r,
			z0: t[2] - r,
			x1: t[0] + r,
			z1: t[2] + r
		}, a = n.rect !== void 0, o = n.height ?? Math.max(t[1], 0), s = this.made++, c = document.createElement("div");
		c.style.position = "absolute", c.style.left = "0", c.style.top = "0", c.style.pointerEvents = "none", c.style.visibility = "hidden";
		let l = document.createElement("div");
		l.style.position = "relative", l.style.width = "max-content", l.style.pointerEvents = "auto", l.style.transition = `opacity 260ms ${Vt.out}`, l.dataset.away = "0";
		let u = null, d = null;
		if (n.leader !== !1) {
			u = document.createElement("div");
			let e = u.style;
			e.position = "absolute", e.left = "0", e.top = "0", e.width = "0", e.height = "0", e.transformOrigin = "0 0", e.pointerEvents = "none";
			let t = document.createElement("div"), n = t.style;
			n.position = "absolute", n.left = "0", n.right = "0", n.top = "-1px", n.height = "2px", n.background = V.inkSoft, n.borderRadius = "1px", n.boxShadow = "0 0 0 1px rgba(255,255,255,0.8)", d = document.createElement("div");
			let r = d.style;
			r.position = "absolute", r.right = "-5px", r.top = "-5px", r.width = "10px", r.height = "10px", r.boxSizing = "border-box", r.background = V.card, r.border = `2.5px solid ${V.inkSoft}`, r.borderRadius = "50%", r.boxShadow = "0 0 0 1px rgba(255,255,255,0.8)", r.transition = `border-color 300ms ${Vt.out}`, u.append(t, d), l.append(u);
		}
		l.append(e), c.append(l), this.layer.append(c), this.sizes?.observe(l);
		let f = n.state ?? null, p = () => {
			if (!d) return;
			let t = f ? dd[f] : getComputedStyle(e).getPropertyValue("--state").trim();
			d.style.borderColor = t || V.inkSoft;
		};
		p();
		let m = d && typeof MutationObserver < "u" ? new MutationObserver(p) : null;
		m?.observe(e, {
			attributes: !0,
			attributeFilter: ["class"]
		});
		let h = new Te();
		this.anchorParent.add(h);
		let g = id({
			root: l,
			lead: u
		}, {
			rect: i,
			height: o,
			sides: n.sides ?? ud
		}, {
			leadPx: () => u ? n.lead ?? 22 : 8,
			obstacles: () => this.obstacles,
			priority: () => n.priority ?? s,
			motion: () => this.motion,
			guarded: () => !1,
			neighbour: () => null,
			insists: () => n.stay !== !1
		}), _ = !1, v = !1, y = NaN, b = NaN, x = {
			element: e,
			get shown() {
				return _ && !v;
			},
			set: (e) => {
				e.rect ? Object.assign(i, e.rect) : e.at && !a && Object.assign(i, {
					x0: e.at[0] - r,
					z0: e.at[2] - r,
					x1: e.at[0] + r,
					z1: e.at[2] + r
				}), e.state !== void 0 && (f = e.state, p()), this.wake();
			},
			place: (e, t, n) => {
				let r = n === "travel";
				r !== v && (v = r, l.style.opacity = r ? "0" : "1", l.style.transition = r ? "opacity 110ms linear" : `opacity 260ms ${Vt.out}`, l.style.pointerEvents = r ? "none" : "auto");
				let [i, a] = g.place(h, e, t), o = l.dataset.away !== "1";
				return o !== _ && (_ = o, c.style.visibility = o ? "visible" : "hidden"), !o || i === y && a === b ? !1 : (y = i, b = a, c.style.transform = `translate(${i}px,${a}px)`, !0);
			},
			remove: () => (this.pins.delete(x), x.dispose(), this.wake(), e),
			reset: () => g.reset(),
			dispose: () => {
				g.release(), m?.disconnect(), this.sizes?.unobserve(l), h.removeFromParent(), e.remove(), c.remove();
			}
		};
		return this.pins.add(x), g.reset(), this.seatingUntil = performance.now() + fd, this.wake(), x;
	}
	update(e, t, n, r, i) {
		if (this.pins.size === 0) return !1;
		this.motion === "travel" && n !== "travel" && this.nudge(), this.motion = n;
		let a = this.obstacles;
		a.propN = 0;
		for (let e of r) {
			if (a.propN >= cd) break;
			let t = a.propN++ * 4;
			a.props[t] = e.left - ld, a.props[t + 1] = e.top - ld, a.props[t + 2] = e.right + ld, a.props[t + 3] = e.bottom + ld;
		}
		a.peopleN = 0, a.width = t.width, a.height = t.height;
		let o = this.anchorParent.matrixWorld;
		for (let n of i) for (let r = 0; r < n.spotCount && a.peopleN < sd; r++) {
			let i = n.spots[r * 2], s = n.spots[r * 2 + 1];
			if (pd.set(i, 0, s).applyMatrix4(o).project(e), pd.z <= -1 || pd.z >= 1) continue;
			let c = (pd.x * .5 + .5) * t.width, l = (-pd.y * .5 + .5) * t.height;
			if (pd.set(i, ad, s).applyMatrix4(o).project(e), pd.z <= -1 || pd.z >= 1) continue;
			let u = (pd.x * .5 + .5) * t.width, d = (-pd.y * .5 + .5) * t.height, f = Math.abs(l - d) * od / 2 + 1, p = a.peopleN++ * 4;
			a.people[p] = Math.min(c, u) - f, a.people[p + 1] = Math.min(l, d), a.people[p + 2] = Math.max(c, u) + f, a.people[p + 3] = Math.max(l, d);
		}
		let s = performance.now() < this.seatingUntil;
		for (let r of this.pins) r.place(e, t, n) && (s = !0);
		return s;
	}
	dispose() {
		for (let e of this.pins) e.dispose();
		this.pins.clear(), this.sizes?.disconnect(), this.layer.remove();
	}
}, hd = { type: "change" }, gd = { type: "start" }, _d = { type: "end" }, vd = new ze(), yd = new ke(), bd = Math.cos(70 * fe.DEG2RAD), xd = new F(), Sd = 2 * Math.PI, $ = {
	NONE: -1,
	ROTATE: 0,
	DOLLY: 1,
	PAN: 2,
	TOUCH_ROTATE: 3,
	TOUCH_PAN: 4,
	TOUCH_DOLLY_PAN: 5,
	TOUCH_DOLLY_ROTATE: 6
}, Cd = 1e-6, wd = class extends d {
	constructor(e, t = null) {
		super(e, t), this.state = $.NONE, this.target = new F(), this.cursor = new F(), this.minDistance = 0, this.maxDistance = 1e400, this.minZoom = 0, this.maxZoom = 1e400, this.minTargetRadius = 0, this.maxTargetRadius = 1e400, this.minPolarAngle = 0, this.maxPolarAngle = Math.PI, this.minAzimuthAngle = -1e400, this.maxAzimuthAngle = 1e400, this.enableDamping = !1, this.dampingFactor = .05, this.enableZoom = !0, this.zoomSpeed = 1, this.enableRotate = !0, this.rotateSpeed = 1, this.keyRotateSpeed = 1, this.enablePan = !0, this.panSpeed = 1, this.screenSpacePanning = !0, this.keyPanSpeed = 7, this.zoomToCursor = !1, this.autoRotate = !1, this.autoRotateSpeed = 2, this.keys = {
			LEFT: "ArrowLeft",
			UP: "ArrowUp",
			RIGHT: "ArrowRight",
			BOTTOM: "ArrowDown"
		}, this.mouseButtons = {
			LEFT: ue.ROTATE,
			MIDDLE: ue.DOLLY,
			RIGHT: ue.PAN
		}, this.touches = {
			ONE: $e.ROTATE,
			TWO: $e.DOLLY_PAN
		}, this.target0 = this.target.clone(), this.position0 = this.object.position.clone(), this.zoom0 = this.object.zoom, this._cursorStyle = "auto", this._domElementKeyEvents = null, this._lastPosition = new F(), this._lastQuaternion = new Fe(), this._lastTargetPosition = new F(), this._quat = new Fe().setFromUnitVectors(e.up, new F(0, 1, 0)), this._quatInverse = this._quat.clone().invert(), this._spherical = new Ze(), this._sphericalDelta = new Ze(), this._scale = 1, this._panOffset = new F(), this._rotateStart = new ot(), this._rotateEnd = new ot(), this._rotateDelta = new ot(), this._panStart = new ot(), this._panEnd = new ot(), this._panDelta = new ot(), this._dollyStart = new ot(), this._dollyEnd = new ot(), this._dollyDelta = new ot(), this._dollyDirection = new F(), this._mouse = new ot(), this._performCursorZoom = !1, this._pointers = [], this._pointerPositions = {}, this._controlActive = !1, this._onPointerMove = Ed.bind(this), this._onPointerDown = Td.bind(this), this._onPointerUp = Dd.bind(this), this._onContextMenu = Pd.bind(this), this._onMouseWheel = Ad.bind(this), this._onKeyDown = jd.bind(this), this._onTouchStart = Md.bind(this), this._onTouchMove = Nd.bind(this), this._onMouseDown = Od.bind(this), this._onMouseMove = kd.bind(this), this._interceptControlDown = Fd.bind(this), this._interceptControlUp = Id.bind(this), this.domElement !== null && this.connect(this.domElement), this.update();
	}
	set cursorStyle(e) {
		this._cursorStyle = e, e === "grab" ? this.domElement.style.cursor = "grab" : this.domElement.style.cursor = "auto";
	}
	get cursorStyle() {
		return this._cursorStyle;
	}
	connect(e) {
		super.connect(e), this.domElement.addEventListener("pointerdown", this._onPointerDown), this.domElement.addEventListener("pointercancel", this._onPointerUp), this.domElement.addEventListener("contextmenu", this._onContextMenu), this.domElement.addEventListener("wheel", this._onMouseWheel, { passive: !1 }), this.domElement.ownerDocument.addEventListener("keydown", this._interceptControlDown, {
			passive: !0,
			capture: !0
		}), this.domElement.style.touchAction = "none";
	}
	disconnect() {
		this.state = $.NONE, this.domElement.removeEventListener("pointerdown", this._onPointerDown), this.domElement.ownerDocument.removeEventListener("pointermove", this._onPointerMove), this.domElement.ownerDocument.removeEventListener("pointerup", this._onPointerUp), this.domElement.removeEventListener("pointercancel", this._onPointerUp), this.domElement.removeEventListener("wheel", this._onMouseWheel), this.domElement.removeEventListener("contextmenu", this._onContextMenu), this.stopListenToKeyEvents(), this.domElement.ownerDocument.removeEventListener("keydown", this._interceptControlDown, { capture: !0 }), this.domElement.ownerDocument.removeEventListener("keyup", this._interceptControlUp, { capture: !0 }), this._controlActive = !1, this._pointers.length = 0, this._pointerPositions = {}, this.domElement.style.touchAction = "", this.domElement.style.cursor = "auto";
	}
	dispose() {
		this.disconnect();
	}
	getPolarAngle() {
		return this._spherical.phi;
	}
	getAzimuthalAngle() {
		return this._spherical.theta;
	}
	getDistance() {
		return this.object.position.distanceTo(this.target);
	}
	listenToKeyEvents(e) {
		e.addEventListener("keydown", this._onKeyDown), this._domElementKeyEvents = e;
	}
	stopListenToKeyEvents() {
		this._domElementKeyEvents !== null && (this._domElementKeyEvents.removeEventListener("keydown", this._onKeyDown), this._domElementKeyEvents = null);
	}
	saveState() {
		this.target0.copy(this.target), this.position0.copy(this.object.position), this.zoom0 = this.object.zoom;
	}
	reset() {
		this.target.copy(this.target0), this.object.position.copy(this.position0), this.object.zoom = this.zoom0, this.object.updateProjectionMatrix(), this.dispatchEvent(hd), this.update(), this.state = $.NONE;
	}
	pan(e, t) {
		this._pan(e, t), this.update();
	}
	dollyIn(e) {
		this._dollyIn(e), this.update();
	}
	dollyOut(e) {
		this._dollyOut(e), this.update();
	}
	rotateLeft(e) {
		this._rotateLeft(e), this.update();
	}
	rotateUp(e) {
		this._rotateUp(e), this.update();
	}
	update(e = null) {
		let t = this.object.position;
		xd.copy(t).sub(this.target), xd.applyQuaternion(this._quat), this._spherical.setFromVector3(xd), this.autoRotate && this.state === $.NONE && this._rotateLeft(this._getAutoRotationAngle(e)), this.enableDamping ? (this._spherical.theta += this._sphericalDelta.theta * this.dampingFactor, this._spherical.phi += this._sphericalDelta.phi * this.dampingFactor) : (this._spherical.theta += this._sphericalDelta.theta, this._spherical.phi += this._sphericalDelta.phi);
		let n = this.minAzimuthAngle, r = this.maxAzimuthAngle;
		isFinite(n) && isFinite(r) && (n < -Math.PI ? n += Sd : n > Math.PI && (n -= Sd), r < -Math.PI ? r += Sd : r > Math.PI && (r -= Sd), n <= r ? this._spherical.theta = Math.max(n, Math.min(r, this._spherical.theta)) : this._spherical.theta = this._spherical.theta > (n + r) / 2 ? Math.max(n, this._spherical.theta) : Math.min(r, this._spherical.theta)), this._spherical.phi = Math.max(this.minPolarAngle, Math.min(this.maxPolarAngle, this._spherical.phi)), this._spherical.makeSafe(), this.enableDamping === !0 ? this.target.addScaledVector(this._panOffset, this.dampingFactor) : this.target.add(this._panOffset), this.target.sub(this.cursor), this.target.clampLength(this.minTargetRadius, this.maxTargetRadius), this.target.add(this.cursor);
		let i = !1;
		if (this.zoomToCursor && this._performCursorZoom || this.object.isOrthographicCamera) this._spherical.radius = this._clampDistance(this._spherical.radius);
		else {
			let e = this._spherical.radius;
			this._spherical.radius = this._clampDistance(this._spherical.radius * this._scale), i = e != this._spherical.radius;
		}
		if (xd.setFromSpherical(this._spherical), xd.applyQuaternion(this._quatInverse), t.copy(this.target).add(xd), this.object.lookAt(this.target), this.enableDamping === !0 ? (this._sphericalDelta.theta *= 1 - this.dampingFactor, this._sphericalDelta.phi *= 1 - this.dampingFactor, this._panOffset.multiplyScalar(1 - this.dampingFactor)) : (this._sphericalDelta.set(0, 0, 0), this._panOffset.set(0, 0, 0)), this.zoomToCursor && this._performCursorZoom) {
			let e = null;
			if (this.object.isPerspectiveCamera) {
				let t = xd.length();
				e = this._clampDistance(t * this._scale);
				let n = t - e;
				this.object.position.addScaledVector(this._dollyDirection, n), this.object.updateMatrixWorld(), i = !!n;
			} else if (this.object.isOrthographicCamera) {
				let t = new F(this._mouse.x, this._mouse.y, 0);
				t.unproject(this.object);
				let n = this.object.zoom;
				this.object.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.object.zoom / this._scale)), this.object.updateProjectionMatrix(), i = n !== this.object.zoom;
				let r = new F(this._mouse.x, this._mouse.y, 0);
				r.unproject(this.object), this.object.position.sub(r).add(t), this.object.updateMatrixWorld(), e = xd.length();
			} else console.warn("WARNING: OrbitControls.js encountered an unknown camera type - zoom to cursor disabled."), this.zoomToCursor = !1;
			e !== null && (this.screenSpacePanning ? this.target.set(0, 0, -1).transformDirection(this.object.matrix).multiplyScalar(e).add(this.object.position) : (vd.origin.copy(this.object.position), vd.direction.set(0, 0, -1).transformDirection(this.object.matrix), Math.abs(this.object.up.dot(vd.direction)) < bd ? this.object.lookAt(this.target) : (yd.setFromNormalAndCoplanarPoint(this.object.up, this.target), vd.intersectPlane(yd, this.target))));
		} else if (this.object.isOrthographicCamera) {
			let e = this.object.zoom;
			this.object.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.object.zoom / this._scale)), e !== this.object.zoom && (this.object.updateProjectionMatrix(), i = !0);
		}
		return this._scale = 1, this._performCursorZoom = !1, i || this._lastPosition.distanceToSquared(this.object.position) > Cd || 8 * (1 - this._lastQuaternion.dot(this.object.quaternion)) > Cd || this._lastTargetPosition.distanceToSquared(this.target) > Cd ? (this.dispatchEvent(hd), this._lastPosition.copy(this.object.position), this._lastQuaternion.copy(this.object.quaternion), this._lastTargetPosition.copy(this.target), !0) : !1;
	}
	_getAutoRotationAngle(e) {
		return e === null ? Sd / 60 / 60 * this.autoRotateSpeed : Sd / 60 * this.autoRotateSpeed * e;
	}
	_getZoomScale(e) {
		let t = Math.abs(e * .01);
		return .95 ** (this.zoomSpeed * t);
	}
	_rotateLeft(e) {
		this._sphericalDelta.theta -= e;
	}
	_rotateUp(e) {
		this._sphericalDelta.phi -= e;
	}
	_panLeft(e, t) {
		xd.setFromMatrixColumn(t, 0), xd.multiplyScalar(-e), this._panOffset.add(xd);
	}
	_panUp(e, t) {
		this.screenSpacePanning === !0 ? xd.setFromMatrixColumn(t, 1) : (xd.setFromMatrixColumn(t, 0), xd.crossVectors(this.object.up, xd)), xd.multiplyScalar(e), this._panOffset.add(xd);
	}
	_pan(e, t) {
		let n = this.domElement;
		if (this.object.isPerspectiveCamera) {
			let r = this.object.position;
			xd.copy(r).sub(this.target);
			let i = xd.length();
			i *= Math.tan(this.object.fov / 2 * Math.PI / 180), this._panLeft(2 * e * i / n.clientHeight, this.object.matrix), this._panUp(2 * t * i / n.clientHeight, this.object.matrix);
		} else this.object.isOrthographicCamera ? (this._panLeft(e * (this.object.right - this.object.left) / this.object.zoom / n.clientWidth, this.object.matrix), this._panUp(t * (this.object.top - this.object.bottom) / this.object.zoom / n.clientHeight, this.object.matrix)) : (console.warn("WARNING: OrbitControls.js encountered an unknown camera type - pan disabled."), this.enablePan = !1);
	}
	_dollyOut(e) {
		this.object.isPerspectiveCamera || this.object.isOrthographicCamera ? this._scale /= e : (console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."), this.enableZoom = !1);
	}
	_dollyIn(e) {
		this.object.isPerspectiveCamera || this.object.isOrthographicCamera ? this._scale *= e : (console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."), this.enableZoom = !1);
	}
	_updateZoomParameters(e, t) {
		if (!this.zoomToCursor) return;
		this._performCursorZoom = !0;
		let n = this.domElement.getBoundingClientRect(), r = e - n.left, i = t - n.top, a = n.width, o = n.height;
		this._mouse.x = r / a * 2 - 1, this._mouse.y = -(i / o) * 2 + 1, this._dollyDirection.set(this._mouse.x, this._mouse.y, 1).unproject(this.object).sub(this.object.position).normalize();
	}
	_clampDistance(e) {
		return Math.max(this.minDistance, Math.min(this.maxDistance, e));
	}
	_handleMouseDownRotate(e) {
		this._rotateStart.set(e.clientX, e.clientY);
	}
	_handleMouseDownDolly(e) {
		this._updateZoomParameters(e.clientX, e.clientY), this._dollyStart.set(e.clientX, e.clientY);
	}
	_handleMouseDownPan(e) {
		this._panStart.set(e.clientX, e.clientY);
	}
	_handleMouseMoveRotate(e) {
		this._rotateEnd.set(e.clientX, e.clientY), this._rotateDelta.subVectors(this._rotateEnd, this._rotateStart).multiplyScalar(this.rotateSpeed);
		let t = this.domElement;
		this._rotateLeft(Sd * this._rotateDelta.x / t.clientHeight), this._rotateUp(Sd * this._rotateDelta.y / t.clientHeight), this._rotateStart.copy(this._rotateEnd), this.update();
	}
	_handleMouseMoveDolly(e) {
		this._dollyEnd.set(e.clientX, e.clientY), this._dollyDelta.subVectors(this._dollyEnd, this._dollyStart), this._dollyDelta.y > 0 ? this._dollyOut(this._getZoomScale(this._dollyDelta.y)) : this._dollyDelta.y < 0 && this._dollyIn(this._getZoomScale(this._dollyDelta.y)), this._dollyStart.copy(this._dollyEnd), this.zoomToCursor && (this._performCursorZoom = !0, this._dollyDirection.set(this._mouse.x, this._mouse.y, 1).unproject(this.object).sub(this.object.position).normalize()), this.update();
	}
	_handleMouseMovePan(e) {
		this._panEnd.set(e.clientX, e.clientY), this._panDelta.subVectors(this._panEnd, this._panStart).multiplyScalar(this.panSpeed), this._pan(this._panDelta.x, this._panDelta.y), this._panStart.copy(this._panEnd), this.update();
	}
	_handleMouseWheel(e) {
		this._updateZoomParameters(e.clientX, e.clientY), e.deltaY < 0 ? this._dollyIn(this._getZoomScale(e.deltaY)) : e.deltaY > 0 && this._dollyOut(this._getZoomScale(e.deltaY)), this.update();
	}
	_handleKeyDown(e) {
		let t = !1;
		switch (e.code) {
			case this.keys.UP:
				e.ctrlKey || e.metaKey || e.shiftKey ? this.enableRotate && this._rotateUp(Sd * this.keyRotateSpeed / this.domElement.clientHeight) : this.enablePan && this._pan(0, this.keyPanSpeed), t = !0;
				break;
			case this.keys.BOTTOM:
				e.ctrlKey || e.metaKey || e.shiftKey ? this.enableRotate && this._rotateUp(-Sd * this.keyRotateSpeed / this.domElement.clientHeight) : this.enablePan && this._pan(0, -this.keyPanSpeed), t = !0;
				break;
			case this.keys.LEFT:
				e.ctrlKey || e.metaKey || e.shiftKey ? this.enableRotate && this._rotateLeft(Sd * this.keyRotateSpeed / this.domElement.clientHeight) : this.enablePan && this._pan(this.keyPanSpeed, 0), t = !0;
				break;
			case this.keys.RIGHT: e.ctrlKey || e.metaKey || e.shiftKey ? this.enableRotate && this._rotateLeft(-Sd * this.keyRotateSpeed / this.domElement.clientHeight) : this.enablePan && this._pan(-this.keyPanSpeed, 0), t = !0;
		}
		t && (e.preventDefault(), this.update());
	}
	_handleTouchStartRotate(e) {
		if (this._pointers.length === 1) this._rotateStart.set(e.pageX, e.pageY);
		else {
			let t = this._getSecondPointerPosition(e), n = .5 * (e.pageX + t.x), r = .5 * (e.pageY + t.y);
			this._rotateStart.set(n, r);
		}
	}
	_handleTouchStartPan(e) {
		if (this._pointers.length === 1) this._panStart.set(e.pageX, e.pageY);
		else {
			let t = this._getSecondPointerPosition(e), n = .5 * (e.pageX + t.x), r = .5 * (e.pageY + t.y);
			this._panStart.set(n, r);
		}
	}
	_handleTouchStartDolly(e) {
		let t = this._getSecondPointerPosition(e), n = e.pageX - t.x, r = e.pageY - t.y, i = Math.sqrt(n * n + r * r);
		this._dollyStart.set(0, i);
	}
	_handleTouchStartDollyPan(e) {
		this.enableZoom && this._handleTouchStartDolly(e), this.enablePan && this._handleTouchStartPan(e);
	}
	_handleTouchStartDollyRotate(e) {
		this.enableZoom && this._handleTouchStartDolly(e), this.enableRotate && this._handleTouchStartRotate(e);
	}
	_handleTouchMoveRotate(e) {
		if (this._pointers.length == 1) this._rotateEnd.set(e.pageX, e.pageY);
		else {
			let t = this._getSecondPointerPosition(e), n = .5 * (e.pageX + t.x), r = .5 * (e.pageY + t.y);
			this._rotateEnd.set(n, r);
		}
		this._rotateDelta.subVectors(this._rotateEnd, this._rotateStart).multiplyScalar(this.rotateSpeed);
		let t = this.domElement;
		this._rotateLeft(Sd * this._rotateDelta.x / t.clientHeight), this._rotateUp(Sd * this._rotateDelta.y / t.clientHeight), this._rotateStart.copy(this._rotateEnd);
	}
	_handleTouchMovePan(e) {
		if (this._pointers.length === 1) this._panEnd.set(e.pageX, e.pageY);
		else {
			let t = this._getSecondPointerPosition(e), n = .5 * (e.pageX + t.x), r = .5 * (e.pageY + t.y);
			this._panEnd.set(n, r);
		}
		this._panDelta.subVectors(this._panEnd, this._panStart).multiplyScalar(this.panSpeed), this._pan(this._panDelta.x, this._panDelta.y), this._panStart.copy(this._panEnd);
	}
	_handleTouchMoveDolly(e) {
		let t = this._getSecondPointerPosition(e), n = e.pageX - t.x, r = e.pageY - t.y, i = Math.sqrt(n * n + r * r);
		this._dollyEnd.set(0, i), this._dollyDelta.set(0, (this._dollyEnd.y / this._dollyStart.y) ** +this.zoomSpeed), this._dollyOut(this._dollyDelta.y), this._dollyStart.copy(this._dollyEnd);
		let a = (e.pageX + t.x) * .5, o = (e.pageY + t.y) * .5;
		this._updateZoomParameters(a, o);
	}
	_handleTouchMoveDollyPan(e) {
		this.enableZoom && this._handleTouchMoveDolly(e), this.enablePan && this._handleTouchMovePan(e);
	}
	_handleTouchMoveDollyRotate(e) {
		this.enableZoom && this._handleTouchMoveDolly(e), this.enableRotate && this._handleTouchMoveRotate(e);
	}
	_addPointer(e) {
		this._pointers.push(e.pointerId);
	}
	_removePointer(e) {
		delete this._pointerPositions[e.pointerId];
		for (let t = 0; t < this._pointers.length; t++) if (this._pointers[t] == e.pointerId) {
			this._pointers.splice(t, 1);
			return;
		}
	}
	_isTrackingPointer(e) {
		for (let t = 0; t < this._pointers.length; t++) if (this._pointers[t] == e.pointerId) return !0;
		return !1;
	}
	_trackPointer(e) {
		let t = this._pointerPositions[e.pointerId];
		t === void 0 && (t = new ot(), this._pointerPositions[e.pointerId] = t), t.set(e.pageX, e.pageY);
	}
	_getSecondPointerPosition(e) {
		let t = e.pointerId === this._pointers[0] ? this._pointers[1] : this._pointers[0];
		return this._pointerPositions[t];
	}
	_customWheelEvent(e) {
		let t = e.deltaMode, n = {
			clientX: e.clientX,
			clientY: e.clientY,
			deltaY: e.deltaY
		};
		switch (t) {
			case 1:
				n.deltaY *= 16;
				break;
			case 2: n.deltaY *= 100;
		}
		return e.ctrlKey && !this._controlActive && (n.deltaY *= 10), n;
	}
};
function Td(e) {
	this.enabled !== !1 && (this._pointers.length === 0 && (this.domElement.setPointerCapture(e.pointerId), this.domElement.ownerDocument.addEventListener("pointermove", this._onPointerMove), this.domElement.ownerDocument.addEventListener("pointerup", this._onPointerUp)), this._isTrackingPointer(e) || (this._addPointer(e), e.pointerType === "touch" ? this._onTouchStart(e) : this._onMouseDown(e), this._cursorStyle === "grab" && (this.domElement.style.cursor = "grabbing")));
}
function Ed(e) {
	this.enabled !== !1 && (e.pointerType === "touch" ? this._onTouchMove(e) : this._onMouseMove(e));
}
function Dd(e) {
	switch (this._removePointer(e), this._pointers.length) {
		case 0:
			this.domElement.releasePointerCapture(e.pointerId), this.domElement.ownerDocument.removeEventListener("pointermove", this._onPointerMove), this.domElement.ownerDocument.removeEventListener("pointerup", this._onPointerUp), this.dispatchEvent(_d), this.state = $.NONE, this._cursorStyle === "grab" && (this.domElement.style.cursor = "grab");
			break;
		case 1:
			let t = this._pointers[0], n = this._pointerPositions[t];
			this._onTouchStart({
				pointerId: t,
				pageX: n.x,
				pageY: n.y
			});
	}
}
function Od(e) {
	let t;
	switch (e.button) {
		case 0:
			t = this.mouseButtons.LEFT;
			break;
		case 1:
			t = this.mouseButtons.MIDDLE;
			break;
		case 2:
			t = this.mouseButtons.RIGHT;
			break;
		default: t = -1;
	}
	switch (t) {
		case ue.DOLLY:
			if (this.enableZoom === !1) return;
			this._handleMouseDownDolly(e), this.state = $.DOLLY;
			break;
		case ue.ROTATE:
			if (e.ctrlKey || e.metaKey || e.shiftKey) {
				if (this.enablePan === !1) return;
				this._handleMouseDownPan(e), this.state = $.PAN;
			} else {
				if (this.enableRotate === !1) return;
				this._handleMouseDownRotate(e), this.state = $.ROTATE;
			}
			break;
		case ue.PAN:
			if (e.ctrlKey || e.metaKey || e.shiftKey) {
				if (this.enableRotate === !1) return;
				this._handleMouseDownRotate(e), this.state = $.ROTATE;
			} else {
				if (this.enablePan === !1) return;
				this._handleMouseDownPan(e), this.state = $.PAN;
			}
			break;
		default: this.state = $.NONE;
	}
	this.state !== $.NONE && this.dispatchEvent(gd);
}
function kd(e) {
	switch (this.state) {
		case $.ROTATE:
			if (this.enableRotate === !1) return;
			this._handleMouseMoveRotate(e);
			break;
		case $.DOLLY:
			if (this.enableZoom === !1) return;
			this._handleMouseMoveDolly(e);
			break;
		case $.PAN:
			if (this.enablePan === !1) return;
			this._handleMouseMovePan(e);
	}
}
function Ad(e) {
	this.enabled !== !1 && this.enableZoom !== !1 && this.state === $.NONE && (e.preventDefault(), this.dispatchEvent(gd), this._handleMouseWheel(this._customWheelEvent(e)), this.dispatchEvent(_d));
}
function jd(e) {
	this.enabled !== !1 && this._handleKeyDown(e);
}
function Md(e) {
	switch (this._trackPointer(e), this._pointers.length) {
		case 1:
			switch (this.touches.ONE) {
				case $e.ROTATE:
					if (this.enableRotate === !1) {
						this.state = $.NONE;
						break;
					}
					this._handleTouchStartRotate(e), this.state = $.TOUCH_ROTATE;
					break;
				case $e.PAN:
					if (this.enablePan === !1) {
						this.state = $.NONE;
						break;
					}
					this._handleTouchStartPan(e), this.state = $.TOUCH_PAN;
					break;
				default: this.state = $.NONE;
			}
			break;
		case 2:
			switch (this.touches.TWO) {
				case $e.DOLLY_PAN:
					if (this.enableZoom === !1 && this.enablePan === !1) return;
					this._handleTouchStartDollyPan(e), this.state = $.TOUCH_DOLLY_PAN;
					break;
				case $e.DOLLY_ROTATE:
					if (this.enableZoom === !1 && this.enableRotate === !1) return;
					this._handleTouchStartDollyRotate(e), this.state = $.TOUCH_DOLLY_ROTATE;
					break;
				default: this.state = $.NONE;
			}
			break;
		default: this.state = $.NONE;
	}
	this.state !== $.NONE && this.dispatchEvent(gd);
}
function Nd(e) {
	switch (this._trackPointer(e), this.state) {
		case $.TOUCH_ROTATE:
			if (this.enableRotate === !1) return;
			this._handleTouchMoveRotate(e), this.update();
			break;
		case $.TOUCH_PAN:
			if (this.enablePan === !1) return;
			this._handleTouchMovePan(e), this.update();
			break;
		case $.TOUCH_DOLLY_PAN:
			if (this.enableZoom === !1 && this.enablePan === !1) return;
			this._handleTouchMoveDollyPan(e), this.update();
			break;
		case $.TOUCH_DOLLY_ROTATE:
			if (this.enableZoom === !1 && this.enableRotate === !1) return;
			this._handleTouchMoveDollyRotate(e), this.update();
			break;
		default: this.state = $.NONE;
	}
}
function Pd(e) {
	this.enabled !== !1 && e.preventDefault();
}
function Fd(e) {
	e.key === "Control" && (this._controlActive = !0, this.domElement.ownerDocument.addEventListener("keyup", this._interceptControlUp, {
		passive: !0,
		capture: !0
	}));
}
function Id(e) {
	e.key === "Control" && (this._controlActive = !1, this.domElement.ownerDocument.removeEventListener("keyup", this._interceptControlUp, {
		passive: !0,
		capture: !0
	}));
}
// src/scene/camera.ts
var Ld = 2, Rd = 2.3, zd = (e, t, n, r, i, a) => ({
	min: [
		e,
		t,
		n
	],
	max: [
		r,
		i,
		a
	]
}), Bd = (e, t) => ({
	min: [
		e.min[0] + t,
		e.min[1],
		e.min[2]
	],
	max: [
		e.max[0] + t,
		e.max[1],
		e.max[2]
	]
});
function Vd(e, t, n, r, i, a, o, s) {
	let c = [];
	for (let l = 0; l < o; l++) for (let u = 0; u < s; u++) c.push(zd(e + (n - e) * l / o, i, t + (r - t) * u / s, e + (n - e) * (l + 1) / o, a, t + (r - t) * (u + 1) / s));
	return c;
}
var Hd = pt.A.rect, Ud = pt.B.rect, Wd = pt.C.rect, Gd = pt.D.rect, Kd = [
	zd(Wd.x0, 0, I.z0, Wd.x1, Nt.height + .2, Nt.doorZ),
	zd(Z.x - Z.width / 2, 0, Z.z, Z.x + Z.width / 2, Z.centreY + Z.height / 2 + .1, Z.z),
	zd(eo[0], 0, eo[2], eo[0], eo[1], eo[2]),
	zd(B.x0, 0, B.zNorth, B.x1, B.postHeight, B.zSouth)
], qd = [...Vd(Mt.x0, Mt.z0, Mt.x1, Mt.z1, jt, R.height, 6, 4), ...Kd], Jd = {
	overview: qd,
	enter: [
		zd(dt.x0 - .8, jt, L.z1 - .6, dt.x1 + .6, 2.7, Mt.z1),
		zd(Dt[0] - .7, 0, Dt[1] - .6, Dt[0] + .7, 2, Dt[1] + .6),
		zd(dt.x0 - .8, 0, L.z1 - 2, Dt[0] + .7, Ld, L.z1 - .6)
	],
	browse: [
		...Vd(Hd.x0, Hd.z0, Hd.x1, Hd.z1, 0, Ld, 2, 2),
		zd(Ud.x0, 0, Ud.z0, Ud.x1, Ld, Ud.z1),
		zd(Et[0] - .4, 0, Et[1] - .4, Et[0] + .4, Rd, Et[1] + .4),
		zd(Hd.x0, jt, Hd.z1, Ud.x1, 0, Mt.z1)
	],
	fit: [
		zd(Wd.x0, 0, I.z0, Wd.x1, Nt.height + .25, Nt.doorZ),
		zd(Wd.x0, 0, Nt.doorZ, Wd.x1, Ld, Wd.z1 + .4),
		zd(yt[0] - .5, 0, yt[1] - .5, yt[0] + .5, Rd, yt[1] + .5)
	],
	pay: [
		zd(11.2, 0, Gd.z0 - .2, I.x1 - .2, Rd, Gd.z1 - .4),
		zd(9.6, 0, Gd.z0 + 1.4, 11.2, Ld, L.z1 + 1),
		zd(Gd.x0 + .6, 0, Gd.z0, 9.6, Ld, Gd.z1),
		zd(ft.x0, jt, L.z1, ft.x1, .4, Mt.z1)
	],
	staff: [
		...Vd(Mt.x0, Hd.z0, Mt.x1, Mt.z1, jt, R.height, 6, 3),
		...Vd(Mt.x0, Mt.z0, Ud.x0, Hd.z0, jt, Nt.height + .2, 3, 2),
		zd(B.x0, 0, B.zNorth, B.x1, B.postHeight, B.zSouth)
	],
	compare: [...qd.map((e) => Bd(e, -Rt)), ...qd.map((e) => Bd(e, Rt))]
}, Yd = [.5, .5], Xd = { browse: [zd(Gd.x0, 0, Gd.z0, Mt.x1, Rd, Gd.z1)] }, Zd = {
	subject: Jd.overview,
	azimuthDeg: 24,
	elevationDeg: 32,
	fov: 24,
	tiltShift: 1,
	fill: 1,
	anchor: Yd
}, Qd = {
	subject: Jd.enter,
	azimuthDeg: 16,
	elevationDeg: 44,
	fov: 22,
	tiltShift: 0,
	fill: .92,
	anchor: [.5, 1]
}, $d = {
	subject: Jd.browse,
	spare: Xd.browse,
	azimuthDeg: -12,
	elevationDeg: 52,
	fov: 22,
	tiltShift: .3,
	fill: .9,
	anchor: Yd
}, ef = {
	subject: Jd.fit,
	azimuthDeg: 14,
	elevationDeg: 44,
	fov: 22,
	tiltShift: 0,
	fill: .88,
	anchor: Yd
}, tf = {
	subject: Jd.pay,
	azimuthDeg: -12,
	elevationDeg: 46,
	fov: 22,
	tiltShift: 0,
	fill: .94,
	anchor: Yd
}, nf = {
	subject: Jd.staff,
	azimuthDeg: 14,
	elevationDeg: 46,
	fov: 22,
	tiltShift: .2,
	fill: .97,
	anchor: Yd
}, rf = {
	subject: Jd.compare,
	azimuthDeg: 0,
	elevationDeg: 62,
	fov: 24,
	tiltShift: .6,
	fill: .98,
	anchor: Yd
}, af = {
	overview: Zd,
	enter: Qd,
	browse: $d,
	fit: ef,
	pay: tf,
	staff: nf,
	compare: rf,
	S01: Zd,
	S02: tf,
	S03: $d,
	S04: ef,
	S05: nf,
	S06: rf,
	S07: Zd,
	S08: Qd
}, of = Math.PI / 180, sf = (e, t) => e[0] * t[0] + e[1] * t[1] + e[2] * t[2];
function cf(e) {
	let t = Math.sin(e.azimuthDeg * of), n = Math.cos(e.azimuthDeg * of), r = Math.sin(e.elevationDeg * of), i = Math.cos(e.elevationDeg * of);
	return {
		back: [
			t * i,
			r,
			n * i
		],
		right: [
			n,
			0,
			-t
		],
		up: [
			-t * r,
			i,
			-n * r
		]
	};
}
var lf = 8;
function uf(e) {
	let t = [];
	for (let n of e) for (let e of [n.min[0], n.max[0]]) for (let r of [n.min[1], n.max[1]]) for (let i of [n.min[2], n.max[2]]) t.push([
		e,
		r,
		i
	]);
	return t;
}
function df(e) {
	let t = [
		1e400,
		1e400,
		1e400
	], n = [
		-1e400,
		-1e400,
		-1e400
	];
	for (let r of e) for (let e = 0; e < 3; e++) r[e] < t[e] && (t[e] = r[e]), r[e] > n[e] && (n[e] = r[e]);
	return [
		(t[0] + n[0]) / 2,
		(t[1] + n[1]) / 2,
		(t[2] + n[2]) / 2
	];
}
var ff = 6, pf = 220, mf = 60, hf = 1.05, gf = 7, _f = 12, vf = 4, yf = 24, bf = 4;
function xf(e, t, n, r) {
	let i = cf(e), a = uf(e.subject), o = df(a), s = a.length, c = s / lf, l = n / 2 / Math.tan(e.fov * of / 2), { bounds: u } = r, [d, f] = e.anchor, p = new Float64Array(s), m = new Float64Array(s), h = new Float64Array(s);
	a.forEach((e, t) => {
		let n = [
			e[0] - o[0],
			e[1] - o[1],
			e[2] - o[2]
		];
		p[t] = sf(n, i.right), m[t] = sf(n, i.up), h[t] = sf(n, i.back);
	});
	let g = new Float64Array(s), _ = uf(e.spare ?? []), v = _.length / lf, y = new Float64Array(_.length), b = new Float64Array(_.length), x = new Float64Array(_.length), S = new Float64Array(_.length);
	_.forEach((e, t) => {
		let n = [
			e[0] - o[0],
			e[1] - o[1],
			e[2] - o[2]
		];
		y[t] = sf(n, i.right), b[t] = sf(n, i.up), x[t] = sf(n, i.back);
	});
	let C = (e, r, i) => {
		let a = 0;
		for (let o = 0; o < v; o++) {
			let s = 1e400, c = -1e400, l = 1e400, u = -1e400;
			for (let i = o * lf; i < (o + 1) * lf; i++) {
				let a = (y[i] - e) * S[i] + t / 2, o = -(b[i] - r) * S[i] + n / 2;
				a < s && (s = a), a > c && (c = a), o < l && (l = o), o > u && (u = o);
			}
			for (let e = 0; e < i.length; e++) {
				let t = i[e], n = Math.min(Math.min(c, t.right) - Math.max(s, t.left), Math.min(u, t.bottom) - Math.max(l, t.top));
				n > 0 && (a += n * n);
			}
		}
		return a;
	}, w = (e, r, i) => {
		let a = 1e400, o = -1e400, y = 1e400, b = -1e400;
		for (let t = 0; t < _.length; t++) S[t] = l / Math.max(.5, e - x[t]);
		for (let r = 0; r < s; r++) {
			g[r] = l / Math.max(.5, e - h[r]);
			let i = p[r] * g[r] + t / 2, s = -m[r] * g[r] + n / 2;
			i < a && (a = i), i > o && (o = i), s < y && (y = s), s > b && (b = s);
		}
		let w = u.left - a - yf, T = u.right - o + yf, E = u.top - y - yf, D = u.bottom - b + yf;
		if (w > T || E > D) return null;
		let O = e / l, k = null;
		for (let e = E; e <= D; e += i) {
			let a = e * O;
			for (let e = w; e <= T; e += i) {
				let i = -e * O, o = !0, s = 1e400, l = -1e400, h = 1e400, _ = -1e400;
				for (let e = 0; e < c && o; e++) {
					let c = 1e400, d = -1e400, f = 1e400, v = -1e400;
					for (let r = e * lf; r < (e + 1) * lf; r++) {
						let e = (p[r] - i) * g[r] + t / 2, o = -(m[r] - a) * g[r] + n / 2;
						e < c && (c = e), e > d && (d = e), o < f && (f = o), o > v && (v = o);
					}
					(c < u.left || d > u.right || f < u.top || v > u.bottom) && (o = !1);
					for (let e = 0; e < r.length && o; e++) {
						let t = r[e];
						c < t.right && d > t.left && f < t.bottom && v > t.top && (o = !1);
					}
					c < s && (s = c), d > l && (l = d), f < h && (h = f), v > _ && (_ = v);
				}
				if (!o) continue;
				let y = u.left, b = u.right, x = u.top, S = u.bottom;
				for (let e = 0; e < r.length; e++) {
					let t = r[e];
					t.bottom > h && t.top < _ && (t.right <= s && t.right > y && (y = t.right), t.left >= l && t.left < b && (b = t.left)), t.right > s && t.left < l && (t.bottom <= h && t.bottom > x && (x = t.bottom), t.top >= _ && t.top < S && (S = t.top));
				}
				let w = ((s - y) * (1 - d) - (b - l) * d) ** 2 + ((h - x) * (1 - f) - (S - _) * f) ** 2 + (v > 0 ? bf * C(i, a, r) : 0);
				(!k || w < k.cost) && (k = {
					side: i,
					lift: a,
					cost: w
				});
			}
		}
		return k;
	}, T = (e) => {
		let t = ff;
		for (let n = ff; n <= pf; n *= hf) {
			let r = w(n, e, _f);
			if (!r) {
				t = n;
				continue;
			}
			let i = n, a = r;
			for (let n = 0; n < gf; n++) {
				let n = (t + i) / 2, r = w(n, e, _f);
				r ? (i = n, a = r) : t = n;
			}
			return {
				distance: i,
				at: a
			};
		}
		return null;
	}, E = T(r.blocks) ?? T([]), D = mf, O = 0, k = 0;
	if (E) {
		let t = E.distance / e.fill, n = w(t, r.blocks, vf) ?? w(t, [], vf);
		D = n ? t : E.distance, O = (n ?? E.at).side, k = (n ?? E.at).lift;
	}
	let A = [
		o[0] + i.back[0] * D + i.right[0] * O + i.up[0] * k,
		o[1] + i.back[1] * D + i.right[1] * O + i.up[1] * k,
		o[2] + i.back[2] * D + i.right[2] * O + i.up[2] * k
	], ee = Math.max(ff, A[1] / Math.max(.05, i.back[1])), j = (e) => Math.round(e * 1e3) / 1e3;
	return {
		position: [
			j(A[0]),
			j(A[1]),
			j(A[2])
		],
		target: [
			j(A[0] - i.back[0] * ee),
			j(A[1] - i.back[1] * ee),
			j(A[2] - i.back[2] * ee)
		],
		fov: e.fov,
		tiltShift: e.tiltShift
	};
}
var Sf = {
	minDistance: 9,
	maxDistance: 220,
	minPolar: .1,
	maxPolar: 1.36,
	panX: 17,
	panZ: 12,
	panY: 3
}, Cf = 1.1, wf = [
	"tx",
	"ty",
	"tz",
	"radius",
	"polar",
	"azimuth",
	"fov"
], Tf = Math.PI / 180, Ef = (e) => e < .5 ? 4 * e * e * e : 1 - (-2 * e + 2) ** 3 / 2, Df = 26, Of = 46, kf = (e, t, n, r, i, a) => ({
	min: [
		e,
		t,
		n
	],
	max: [
		r,
		i,
		a
	]
});
function Af(e, t, n, r, i) {
	let a = [];
	for (let o = 0; o < r; o++) for (let s = 0; s < i; s++) a.push(kf(e.x0 + (e.x1 - e.x0) * o / r, t, e.z0 + (e.z1 - e.z0) * s / i, e.x0 + (e.x1 - e.x0) * (o + 1) / r, n, e.z0 + (e.z1 - e.z0) * (s + 1) / i));
	return a;
}
function jf() {
	let e = af, t = (e) => ({
		...e,
		anchor: [.5, .5]
	});
	return {
		overview: t(e.overview),
		checkout: t(e.pay),
		entrance: t(e.enter),
		browse: t(e.browse),
		fitting: t(e.fit),
		staff: t(e.staff),
		walkway: {
			subject: [kf(L.x0, 0, L.z0 - .6, L.x1, 2, L.z1), kf(L.x0, jt, L.z1, L.x1, .4, Mt.z1)],
			azimuthDeg: 8,
			elevationDeg: 42,
			fov: 22,
			tiltShift: .2,
			fill: .96,
			anchor: [.5, .7]
		},
		plan: {
			subject: Af(Mt, jt, R.height, 6, 4),
			azimuthDeg: 0,
			elevationDeg: Mf,
			fov: 24,
			tiltShift: 0,
			fill: .97,
			anchor: [.5, .5]
		}
	};
}
var Mf = 90 - Sf.minPolar / Tf - .4;
function Nf(e, t) {
	let n = Af(e, jt, t, 4, 3);
	return {
		overview: {
			subject: n,
			azimuthDeg: 24,
			elevationDeg: 32,
			fov: 24,
			tiltShift: 1,
			fill: .95,
			anchor: [.5, .5]
		},
		plan: {
			subject: n,
			azimuthDeg: 0,
			elevationDeg: Mf,
			fov: 24,
			tiltShift: 0,
			fill: .97,
			anchor: [.5, .5]
		}
	};
}
var Pf = new F(), Ff = new Ze();
function If(e) {
	let { camera: t, dom: n } = e, r = e.store ? jf() : Nf(e.slab, e.height), i = /* @__PURE__ */ new Set(), a = (e) => i.forEach((t) => t(e));
	t.near = 1.5, t.far = 520, t.updateProjectionMatrix();
	let o = new wd(t, n);
	o.enableDamping = !0, o.dampingFactor = .085, o.rotateSpeed = .55, o.zoomSpeed = .85, o.panSpeed = .8, o.screenSpacePanning = !1, o.zoomToCursor = !0, o.minDistance = Sf.minDistance, o.maxDistance = Sf.maxDistance, o.minPolarAngle = Sf.minPolar, o.maxPolarAngle = Sf.maxPolar, o.enabled = e.orbit;
	let s = {
		tx: 0,
		ty: 0,
		tz: 0,
		radius: 40,
		polar: 1,
		azimuth: 0,
		fov: 24
	}, c = { ...s }, l = null, u = "overview", d = !1, f = 0, p = Cf, m = !1, h = 0, g = 0, _ = null, v = e.store ? Sf.panX : (e.slab.x1 - e.slab.x0) / 2 + 2, y = e.store ? Sf.panZ : (e.slab.z1 - e.slab.z0) / 2 + 2, b = e.store ? 0 : (e.slab.x0 + e.slab.x1) / 2, x = e.store ? 0 : (e.slab.z0 + e.slab.z1) / 2, S = (e) => "target" in e, C = (t) => {
		let n = typeof t == "string" ? r[t] : t;
		if (!n) throw Error(`OmniFlow world: no view named "${String(t)}". Known: ${Object.keys(r).join(", ")}`);
		if (S(n)) return {
			orbit: {
				tx: n.target[0],
				ty: n.target[1],
				tz: n.target[2],
				radius: n.distance,
				polar: (90 - n.elevationDeg) * Tf,
				azimuth: n.azimuthDeg * Tf,
				fov: n.fov ?? 24
			},
			tiltShift: n.tiltShift ?? 0
		};
		let i = {
			subject: n.subject,
			azimuthDeg: n.azimuthDeg,
			elevationDeg: n.elevationDeg,
			fov: n.fov ?? 24,
			tiltShift: n.tiltShift ?? 0,
			fill: n.fill ?? .95,
			anchor: n.anchor ?? [.5, .5]
		}, a = e.size(), o = xf(i, Math.max(1, a.width), Math.max(1, a.height), e.clear());
		return Ff.setFromVector3(Pf.set(o.position[0] - o.target[0], o.position[1] - o.target[1], o.position[2] - o.target[2])), {
			orbit: {
				tx: o.target[0],
				ty: o.target[1],
				tz: o.target[2],
				radius: Ff.radius,
				polar: Ff.phi,
				azimuth: Ff.theta,
				fov: o.fov
			},
			tiltShift: o.tiltShift
		};
	}, w = () => {
		Ff.set(s.radius, s.polar, s.azimuth), t.position.setFromSpherical(Ff).add(Pf.set(s.tx, s.ty, s.tz)), t.lookAt(s.tx, s.ty, s.tz), Math.abs(t.fov - s.fov) > 1e-4 && (t.fov = s.fov, t.updateProjectionMatrix()), o.target.set(s.tx, s.ty, s.tz);
	}, T = () => {
		let e = _;
		_ = null, e?.();
	}, E = (t) => {
		Object.assign(s, t.orbit), g = t.tiltShift, d = !1, w(), o.update(), T(), e.wake();
	}, D = () => {
		let n = o.target;
		Ff.setFromVector3(Pf.copy(t.position).sub(n)), Object.assign(s, {
			tx: n.x,
			ty: n.y,
			tz: n.z,
			radius: Ff.radius,
			polar: Ff.phi,
			azimuth: Ff.theta,
			fov: t.fov
		}), c = { ...s }, f = 0, d = !0, pa(), a("fly"), e.wake();
	}, O = () => {
		d && T(), d = !1, m = !0, fa(), a("user"), e.wake();
	}, k = () => {
		h = .6, e.wake();
	};
	return o.addEventListener("start", O), o.addEventListener("change", k), {
		flyTo: (e, t) => {
			T(), u = e, m = !1;
			let n = C(e);
			return l = n, p = t?.seconds ?? 1.1, t?.immediate || ba() || p <= 0 ? (pa(), E(n), Promise.resolve()) : (D(), new Promise((e) => {
				_ = e;
			}));
		},
		define: (e, t) => {
			r[e] = t;
		},
		names: () => Object.keys(r),
		get flying() {
			return d;
		},
		get userMoved() {
			return m;
		},
		get orbit() {
			return o.enabled;
		},
		set orbit(e) {
			o.enabled = e;
		},
		pose: () => ({
			position: [
				t.position.x,
				t.position.y,
				t.position.z
			],
			target: [
				o.target.x,
				o.target.y,
				o.target.z
			],
			fov: t.fov
		}),
		onMove: (e) => (i.add(e), () => i.delete(e)),
		get tiltShift() {
			return g;
		},
		recompose: () => {
			if (m) return;
			let e = C(u);
			l = e, d || E(e);
		},
		update: (e) => {
			let n = !1;
			if (d && l) {
				f += e;
				let t = Ef(Math.min(1, f / p)), r = { ...l.orbit };
				for (; r.azimuth - c.azimuth > Math.PI;) r.azimuth -= Math.PI * 2;
				for (; r.azimuth - c.azimuth < -Math.PI;) r.azimuth += Math.PI * 2;
				for (let e of wf) s[e] = c[e] + (r[e] - c[e]) * t;
				w(), n = !0, f >= p && (d = !1, o.update(), T(), a("rest"));
			} else {
				o.enabled && o.update();
				let r = o.target, i = Math.max(v, Math.abs((l?.orbit.tx ?? b) - b) + 1), s = Math.max(y, Math.abs((l?.orbit.tz ?? x) - x) + 1), c = fe.clamp(r.x, b - i, b + i), u = fe.clamp(r.y, 0, Sf.panY), d = fe.clamp(r.z, x - s, x + s);
				(c !== r.x || u !== r.y || d !== r.z) && (t.position.x += c - r.x, t.position.y += u - r.y, t.position.z += d - r.z, r.set(c, u, d)), h > 0 && (h -= e, n = !0, h <= 0 && a("rest"));
			}
			let r = (l?.tiltShift ?? 0) * fe.smoothstep(t.position.distanceTo(o.target), Df, Of), i = d || n ? g + (r - g) * (1 - Math.exp(-e / .12)) : r;
			return Math.abs(i - g) > .002 && (n = !0), g = i, n;
		},
		dispose: () => {
			o.removeEventListener("start", O), o.removeEventListener("change", k), o.dispose(), i.clear();
		}
	};
}
// src/scene/build/fitting.ts
function Lf(e) {
	let { height: t, panel: n, jamb: r, headerHeight: i, doorZ: a, doorHeight: o } = Nt, s = gt.firstX, c = s + gt.w * 8, l = gt.z0, u = a - n - l, d = t - z.top, f = .1, p = R.capWidth, m = l - f / 2, h = a - n / 2;
	e.matte.box(c - s + f, d, f, (s + c) / 2, z.top + d / 2, l - f / 2, J.white), ls(e, s - p / 2, m, c + p / 2, m, t);
	for (let i = 0; i <= 8; i++) {
		let o = s + i * gt.w;
		e.matte.box(f, d, u, o, z.top + d / 2, l + u / 2, J.white), ls(e, o, m + p / 2, o, h - p / 2, t);
		let c = i === 0 ? 0 : r, g = i === 8 ? 0 : r, _ = o - c - (i === 0 ? f / 2 : 0), v = o + g + (i === 8 ? f / 2 : 0);
		e.matte.box(v - _, d, n, (_ + v) / 2, z.top + d / 2, a - n / 2, J.white);
	}
	e.matte.box(c - s + f, i, n, (s + c) / 2, o + i / 2, a - n / 2, J.white), ls(e, s - p / 2, h, c + p / 2, h, t);
	for (let t = 0; t < 8; t++) {
		let n = Fa(Ia(`fit-${t}`)), r = Fa(Ia(`fit-extra-${t}`)), [i] = _t(t), a = gt.w - f, o = t % 2 == 0 ? 1 : -1, s = a - .14;
		e.matte.rbox(s, .05, .34, .014, i, .455, l + .2, J.whiteTop, void 0, 1), e.satin.box(.03, .43, .03, i - s / 2 + .06, .215, l + .32, J.ink), e.satin.box(.03, .43, .03, i + s / 2 - .06, .215, l + .32, J.ink), e.satin.box(.012, 1.42, .52, i + o * (a / 2 - .009), 1.02, l + 1.05, J.mirror), e.satin.box(.01, 1.46, .56, i + o * (a / 2 - .005), 1.02, l + 1.05, J.ink);
		let c = 2 + +!!X(n, .4);
		for (let t = 0; t < c; t++) e.satin.cyl(.011, .011, .07, i - o * (a / 2 - .035), 1.55, l + .75 + t * .2 + Y(n, -.02, .02), J.ink, { rz: Math.PI / 2 }, 6);
		e.matte.cyl(.3, .3, .012, i - o * .08, .006, l + 1.12, J.stone, void 0, 24);
		let u = i - o * (a / 2 - .22), d = l + 1.5 + Y(n, -.05, .05);
		e.matte.cyl(.165, .165, .045, u, .455, d, J.whiteTop, void 0, 20), e.satin.cyl(.15, .15, .012, u, .427, d, J.ink, void 0, 20);
		let p = Y(n, 0, Math.PI / 2);
		for (let t = 0; t < 3; t++) {
			let n = p + t * Math.PI * 2 / 3;
			e.satin.rod(u + Math.cos(n) * .1, .42, d + Math.sin(n) * .1, u + Math.cos(n) * .17, 0, d + Math.sin(n) * .17, .012, J.ink, 6);
		}
		if (e.satin.cyl(.125, .125, .01, u, .16, d, J.ink, void 0, 16), X(n, .75) && Ko(e, n, i - o * (a / 2 - .05), 1.53, l + .75, o * Math.PI / 2, 1), e.matte.box(a - .02, .62, .012, i, .79, l + .006, J.stone), X(r, .6) && qo(e, r, i + o * Y(r, .12, s / 2 - .2), .48, l + .2, 1 + Math.floor(r() * 3), void 0, .3, .24), X(r, .4) && Ko(e, r, i - o * (a / 2 - .05), 1.53, l + .95, o * Math.PI / 2, 1), X(r, .55)) {
			let t = i + o * (a / 2 - .03), n = l + 1.62 + Y(r, -.04, .04);
			e.satin.cyl(.009, .009, .08, t, 1.62, n, J.ink, { rz: Math.PI / 2 }, 6);
			let s = 1 + Math.floor(r() * 3);
			for (let r = 0; r < s; r++) {
				let i = o * -(.012 + r * .016);
				e.satin.rod(t + i, 1.6, n, t + i, 1.5, n - .19, .006, J.stone, 5), e.satin.rod(t + i, 1.6, n, t + i, 1.5, n + .19, .006, J.stone, 5), e.satin.rod(t + i, 1.5, n - .19, t + i, 1.5, n + .19, .006, J.stone, 5);
			}
		}
		if (X(r, .35)) {
			let t = i - o * (a / 2 - .2);
			e.matte.cyl(.12, .095, .26, t, .13, l + .62, J.stone, void 0, 14), e.satin.cyl(.124, .124, .012, t, .262, l + .62, J.ink, void 0, 14);
		}
	}
}
// src/scene/build/props.ts
function Rf(e, t, n, r, i, a, o, s) {
	let c = La(t, [
		J.stone,
		J.stone,
		J.white,
		J.line
	]), l = Y(t, -.09, .09);
	return e.at(n, r, i, l, () => {
		e.matte.rbox(a, s, o, .008, 0, s / 2, 0, c, void 0, 1), e.satin.box(a + .003, .002, .05, 0, s + .001, 0, J.goldTop), e.satin.box(.002, s * .3, .05, a / 2 + .001, s * .85, 0, J.gold), e.satin.box(.002, s * .3, .05, -a / 2 - .001, s * .85, 0, J.gold), X(t, .7) && e.matte.box(.002, .09, .13, -a / 2 - .0015, s * .42, Y(t, -.08, .08), J.white);
	}), s;
}
function zf(e, t, n, r, i) {
	let a = 0, o = Y(t, .46, .56), s = Y(t, .5, .64);
	for (let c = 0; c < i; c++) {
		let i = Y(t, .26, .4);
		Rf(e, t, n - o / 2 - .03 + Y(t, -.015, .015), a, r + Y(t, -.03, .03), o, s, i), a += i, o *= Y(t, .8, .96), s *= Y(t, .78, .96);
	}
}
function Bf(e) {
	let t = Fa(Ia("feature-wall")), n = gt.firstX + gt.w * 8 + .5, r = 2.3, i = n + r / 2, a = I.z0;
	e.satin.box(2.2199999999999998, .06, .4, i, .03, a + .25, J.ink), e.matte.rbox(r, .34, .5, .014, i, .23, a + .25, J.white, void 0, 1), e.matte.box(r, 1.75, .08, i, 1.275, a + .04, J.white), ls(e, i - r / 2, a + .04, i + r / 2, a + .04, 2.15);
	for (let n of [
		-.74,
		.02,
		.76
	]) {
		let r = i + n;
		e.satin.rod(r, 1.68, a + .08, r, 1.63, a + .4, .012, J.ink), e.at(r, 0, a + .08, -Math.PI / 2, () => Go(e, t, .02, 1.67, 0, 2 + Math.floor(t() * 2), n === .02 ? "long" : "outer", 1.1799999999999997));
	}
	e.matte.rbox(2.0999999999999996, .034, .3, .01, i, 1.92, a + .23, J.whiteTop, void 0, 1);
	for (let n = 0; n < 5; n++) {
		let r = i - .8 + n * .4;
		n === 3 ? Qo(e, r, 1.9369999999999998, a + .23, Y(t, -.2, .2)) : X(t, .2) || qo(e, t, r, 1.9369999999999998, a + .22, 1 + Math.floor(t() * 3));
	}
	for (let [n, r] of [
		[-.78, 2],
		[-.42, 1],
		[.66, 3]
	]) qo(e, t, i + n, .4, a + .3, r, La(t, [
		J.white,
		J.stone,
		J.ink
	]), .3, .2);
	let o = n + r + .5;
	e.at(o, 0, a + .11, 0, () => {
		e.satin.box(.6, 1.86, .03, 0, .93, 0, J.ink, { rx: -.085 }), e.satin.box(.53, 1.79, .008, 0, .93, .018, J.mirror, { rx: -.085 });
	});
}
function Vf(e) {
	let t = Fa(Ia("stock-corner")), n = I.z0 + .42, r = .86, i = .6;
	e.at(10.45, 0, n, .04, () => {
		for (let t of [-1, 1]) for (let n of [-1, 1]) e.satin.cyl(.045, .045, .03, t * (r / 2 - .06), .045, n * (i / 2 - .06), J.ink, { rz: Math.PI / 2 }, 12), e.satin.rbox(.026, 1.42, .026, .006, t * (r / 2 - .013), .1 + .71, n * (i / 2 - .013), J.ink, void 0, 1);
		e.satin.box(r, .03, i, 0, .105, 0, J.ink), e.matte.box(.8, .022, .54, 0, .82, 0, J.whiteTop);
		for (let t of [
			.5,
			1.15,
			1.5070000000000001
		]) {
			e.satin.rod(-.417, t, -.287, r / 2 - .013, t, -.287, .009, J.ink, 6);
			for (let n of [-1, 1]) e.satin.rod(n * (r / 2 - .013), t, -.287, n * (r / 2 - .013), t, i / 2 - .013, .009, J.ink, 6);
		}
		let n = .12;
		n += Rf(e, t, -.16, n, 0, .44, .48, .34), Rf(e, t, -.14, n, .01, .38, .4, .26), Rf(e, t, .24, .12, .02, .3, .44, .42), n = .831, n += Rf(e, t, .1, n, 0, .5, .46, .3), Rf(e, t, .02, n, -.02, .34, .36, .22);
	}), Hf(e, t, 9.15, I.z0 + .34);
}
function Hf(e, t, n, r) {
	let i = Rf(e, t, n, 0, r, .52, .5, .36);
	Rf(e, t, n + .5, 0, r + .02, .4, .44, .3), Rf(e, t, n + .08, i, r, .4, .38, .24);
}
function Uf(e) {
	let t = Fa(Ia("east-wall")), n = I.x1;
	zf(e, t, n, -7.1, 3), zf(e, t, n, -6.35, 2), zf(e, t, n, -5.2, 4);
	let r = n - .3, i = -4.15;
	e.satin.cyl(.2, .17, .52, r, .26, i, J.ink, void 0, 20);
	let a = [
		J.maroon,
		J.gold,
		J.white,
		J.maroon,
		J.stone,
		J.gold
	];
	a.forEach((n, o) => {
		let s = o / a.length * Math.PI * 2 + .4, c = o === 0 ? 0 : .105, l = Y(t, .78, 1.02);
		e.matte.cyl(.036, .036, l, r + Math.cos(s) * c, .12 + l / 2, i + Math.sin(s) * c, n, {
			rx: Math.sin(s) * .09,
			rz: -Math.cos(s) * .09
		}, 10);
	}), e.at(n - .06, 0, -3.15, 0, () => {
		let t = .2;
		for (let n of [-1, 1]) e.satin.rod(-.3, .04, n * .19, -.3 + Math.sin(t) * 1.25, .04 + Math.cos(t) * 1.25, n * .19, .014, J.ink), e.satin.cyl(.1, .1, .04, -.27, .1, n * .25, J.ink, { rx: Math.PI / 2 }, 16);
		for (let n of [
			.35,
			.68,
			1
		]) e.satin.rod(-.3 + Math.sin(t) * 1.25 * n, .04 + Math.cos(t) * 1.25 * n, -.19, -.3 + Math.sin(t) * 1.25 * n, .04 + Math.cos(t) * 1.25 * n, .19, .011, J.ink, 6);
		e.satin.box(.26, .012, .42, -.43, .012, 0, J.ink);
	});
}
function Wf(e) {
	let t = Fa(Ia("baskets")), n = I.x0 + .36, r = [[dt.z - .62, 7], [dt.z - 1.22, 4]];
	for (let [i, a] of r) e.at(n, 0, i, Y(t, -.06, .06), () => {
		e.satin.box(.5, .04, .38, 0, .02, 0, J.ink), e.satin.rbox(.44, .22, .32, .03, 0, .15, 0, J.ink, void 0, 1);
		for (let n = 0; n < a; n++) {
			let r = .27 + n * .055;
			e.satin.rbox(.47, .022, .35, .01, Y(t, -.006, .006), r, Y(t, -.006, .006), n % 2 == 0 ? J.ink : J.inkSoft, void 0, 1);
		}
		let n = .27 + (a - 1) * .055 + .02;
		e.satin.rod(-.2, n, -.06, .2, n, -.06, .009, J.gold, 6), e.satin.rod(-.2, n, .07, .2, n, .07, .009, J.gold, 6);
	});
}
function Gf(e) {
	let t = Fa(Ia("fitting-returns")), n = I.x0 + .42, r = 1.6;
	e.at(n, 0, -5.25, Math.PI / 2 + .03, () => {
		$o(e, -.78, .56, 1.6300000000000001), $o(e, .78, .56, 1.6300000000000001), e.satin.rod(-.84, r, 0, .84, r, 0, Yo, J.ink), e.satin.rod(-.78, .2, 0, .78, .2, 0, .011, J.ink), Uo(e, t, -.73, .73, r, {
			mix: "mixed",
			maxDrop: 1.34,
			tagShare: .2,
			runLength: [1, 2],
			gapChance: .34
		});
	});
	let i = -4.4 + .62;
	e.satin.cyl(.24, .24, .05, n + .02, .025, i, J.ink, void 0, 24), e.matte.cyl(.27, .28, .36, n + .02, .05 + .18, i, J.stone, void 0, 24), e.matte.cyl(.25, .27, .03, n + .02, .425, i, J.whiteTop, void 0, 24);
}
function Kf(e) {
	Bf(e), Gf(e), Vf(e), Uf(e), Wf(e);
}
// src/scene/build/index.ts
function qf(e, t) {
	let n = new Ae(I.x1 - I.x0, I.z1 - I.z0).rotateX(-Math.PI / 2), r = e.rect(t, {
		x: 0,
		y: 0,
		w: 0,
		h: 0,
		turned: !1
	}), a = n.getAttribute("position"), o = new Float32Array(a.count * 2);
	for (let t = 0; t < a.count; t++) {
		let n = (a.getX(t) - I.x0) / (I.x1 - I.x0), i = (a.getZ(t) - I.z0) / (I.z1 - I.z0);
		bo.place(r, n, i, e.size, o, t * 2);
	}
	return n.setAttribute("uv1", new i(o, 2)), n;
}
function Jf(e) {
	let t = e.getAttribute("position"), n = new Float32Array(t.count);
	for (let e = 0; e < t.count; e++) n[e] = +(t.getX(e) > 0);
	return e.setAttribute("aEnd", new i(n, 1)), e;
}
var Yf = null;
function Xf() {
	if (Yf) return Yf;
	let e = new bo(), t = e.addAnchor(I.x1 - I.x0, I.z1 - I.z0), n = new is(e), r = new Do(), i = n.lines;
	hs(n), rs(n), Lf(n), Ga(n), Kf(n), po(n, r, i);
	let a = n.matte.triangles + n.satin.triangles + r.triangles;
	return e.pack(), Yf = {
		matte: n.matte.build(),
		satin: n.satin.build(),
		fine: Jf(r.build()),
		lines: i.build(),
		floor: qf(e, t),
		triangles: a,
		lightmapDensity: e.density
	}, Yf;
}
// src/scene/build/closedLane.ts
var Zf = {
	height: .9,
	pole: .024,
	base: .14,
	baseHeight: .03,
	ball: .04
}, Qf = {
	y: .8,
	height: .05,
	width: .03
}, $f = .3, ep = null;
function tp() {
	if (ep) return ep;
	let e = new Do(), { w: t, d: n } = xt, r = -t / 2 - $f, i = n / 2 - .04;
	for (let t of [-1, 1]) {
		let n = t * i;
		e.cyl(Zf.base - .015, Zf.base, Zf.baseHeight, r, Zf.baseHeight / 2, n, J.ink, void 0, 20), e.cyl(Zf.pole, Zf.pole, Zf.height - Zf.baseHeight, r, (Zf.height + Zf.baseHeight) / 2, n, J.ink, void 0, 10), e.ball(Zf.ball, r, Zf.height, n, J.ink);
	}
	return e.box(Qf.width, Qf.height, i * 2, r, Qf.y, 0, J.ink), e.rbox(.36, .46, .46, .05, t / 2 - .2, Pt.topY + .23, -.12, J.stone, void 0, 3), ep = e.build(), ep;
}
// src/scene/FloorMaterial.ts
var np = (e) => Number.isInteger(e) ? `${e}.0` : `${e}`, rp = (e) => `vec4(${np((e.x0 + e.x1) / 2)}, ${np((e.z0 + e.z1) / 2)}, ${np((e.x1 - e.x0) / 2)}, ${np((e.z1 - e.z0) / 2)})`, ip = mt.map((e) => rp(pt[e].rect)), ap = (L.z0 + L.z1) / 2, op = "\nvarying vec2 vPlan;\nuniform vec3 uLetter;\nuniform vec3 uLine;\nconst float TILE = 1.2;\nconst float JOINT = 0.02;\n\nfloat planHash(vec2 p) {\n  p = fract(p * vec2(123.34, 456.21));\n  p += dot(p, p + 45.32);\n  return fract(p.x * p.y);\n}\nfloat planNoise(vec2 p) {\n  vec2 i = floor(p);\n  vec2 u = fract(p);\n  u = u * u * (3.0 - 2.0 * u);\n  return mix(mix(planHash(i), planHash(i + vec2(1.0, 0.0)), u.x), mix(planHash(i + vec2(0.0, 1.0)), planHash(i + vec2(1.0, 1.0)), u.x), u.y);\n}\nfloat planRect(vec2 p, vec4 r) {\n  vec2 d = abs(p - r.xy) - r.zw;\n  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);\n}\n// A joint keeps its energy when it gets thinner than a pixel, so the far floor does not shimmer or go grey.\nfloat planJoint(float c) {\n  float d = fwidth(c);\n  float dist = abs(fract(c / TILE - 0.5) - 0.5) * TILE;\n  float w = max(JOINT, d);\n  return (1.0 - smoothstep(w * 0.5 - d * 0.5, w * 0.5 + d * 0.5, dist)) * min(1.0, JOINT / w);\n}\n", sp = `
{
  vec2 pp = vPlan;
  float px = max(fwidth(pp.x), fwidth(pp.y));
  float tileTone = planHash(floor(pp / TILE)) - 0.5;
  float mottle = planNoise(pp * 0.42) * 0.6 + planNoise(pp * 2.6) * 0.4 - 0.5;
  vec3 base = diffuseColor.rgb * (1.0 + tileTone * 0.02 + mottle * 0.034);

  float zone = 0.0;
  float hair = 0.0;
  float sd;
  ${ip.map((e) => `sd = planRect(pp, ${e}); zone = max(zone, 1.0 - smoothstep(-px, px, sd)); hair = max(hair, 1.0 - smoothstep(0.02 - px, 0.02 + px, abs(sd + 0.02)));`).join("\n  ")}
  base *= mix(1.0, 0.9, zone);

  float walk = 1.0 - smoothstep(-px, px, planRect(pp, ${rp(L)}));
  base *= mix(1.0, 1.045, walk);

  float joint = max(planJoint(pp.x), planJoint(pp.y));
  base *= 1.0 - joint * 0.2;

  // Faint print of each zone border: what stays on the floor when the ink hairline lifts.
  base = mix(base, uLine, hair * 0.85);

  // Direction chevrons along the middle of the walkway, entrance to exit.
  float cx = mod(pp.x + 13.2, 2.4) - 1.2;
  float cz = pp.y - ${np(ap)};
  float arm = abs(cx - (0.15 - abs(cz) * 0.85)) * 0.762;
  float chevron = (1.0 - smoothstep(0.03 - px, 0.03 + px, arm)) * (1.0 - smoothstep(0.2 - px, 0.2 + px, abs(cz)));
  chevron *= step(abs(pp.x), 13.3);
  base = mix(base, uLetter, chevron * 0.9);

  diffuseColor.rgb = base;
}
`;
function cp() {
	let e = new P({
		color: H(V.floor, $t),
		roughness: .58,
		metalness: 0
	}), t = H(V.floorLetter, $t), n = H(V.line, $t);
	return e.onBeforeCompile = (e) => {
		e.uniforms.uLetter = { value: t }, e.uniforms.uLine = { value: n }, e.vertexShader = e.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPlan;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlan = position.xz;"), e.fragmentShader = e.fragmentShader.replace("#include <common>", `#include <common>\n${op}`).replace("#include <color_fragment>", `#include <color_fragment>\n${sp}`), ln(e);
	}, e.customProgramCacheKey = () => "omniflow-floor", e;
}
var lp = cp(), up = 1.6, dp = .72, fp = pt.D.rect, pp = fp.z1 + .1, mp = [fp.x0 + .6, fp.z0 + .5], hp = class {
	posts = [];
	belts = [];
	post(e, t) {
		for (let n = 0; n < this.posts.length / 2; n++) if (Math.hypot(this.posts[n * 2] - e, this.posts[n * 2 + 1] - t) < .06) return n;
		return this.posts.push(e, t), this.posts.length / 2 - 1;
	}
	chain(e) {
		let t = this.post(e[0][0], e[0][1]);
		for (let n = 1; n < e.length; n++) {
			let [r, i] = e[n - 1], [a, o] = e[n], s = Math.max(1, Math.ceil(Math.hypot(a - r, o - i) / up));
			for (let e = 1; e <= s; e++) {
				let n = this.post(r + (a - r) * e / s, i + (o - i) * e / s);
				n !== t && this.belts.push(t, n), t = n;
			}
		}
	}
};
function gp(e, t) {
	let [n, r] = t[0], i = t[t.length - 1], a = i[1] >= r, o = a ? Math.min(i[1], pp - .15) : Math.max(i[1], fp.z0 + .2);
	e.chain([[n - dp, o], [n - dp, r - (a ? .4 : -.4)]]);
}
function _p(e, t) {
	let n = [];
	for (let [e] of t) (n.length === 0 || Math.abs(n[n.length - 1] - e) > .05) && n.push(e);
	if (n.length < 4) return !1;
	let r = -1e400, i = 1e400;
	for (let [, e] of t.slice(1)) r = Math.max(r, e), i = Math.min(i, e);
	let a = Math.abs(n[0] - n[1]) / 2, o = Math.sign(n[1] - n[0]), s = (e) => n[e] + o * a, c = Math.min(r + a, pp), l = n.length - 1;
	return e.chain([
		[s(0), r - a],
		[s(0), i - a],
		[s(2), i - a],
		[s(2), r - a]
	]), e.chain([
		[n[0] - o * a, r - a],
		[n[0] - o * a, c],
		[s(l), c],
		[s(l), i]
	]), e.chain([[s(1), c], [s(1), i + a]]), !0;
}
function vp(e, t) {
	let n = new hp();
	t.length >= 2 && (e === "serpentine" && _p(n, t) || gp(n, t));
	let r = Math.min(n.posts.length / 2, 28), i = /* @__PURE__ */ new Float32Array(56);
	for (let e = 0; e < 28; e++) e < r ? (i[e * 2] = n.posts[e * 2], i[e * 2 + 1] = n.posts[e * 2 + 1]) : (i[e * 2] = mp[0], i[e * 2 + 1] = mp[1]);
	let a = /* @__PURE__ */ new Uint8Array(60), o = 0;
	for (let e = 0; e < n.belts.length / 2 && o < 30; e++) {
		let t = n.belts[e * 2], i = n.belts[e * 2 + 1];
		t >= r || i >= r || (a[o * 2] = t, a[o * 2 + 1] = i, o++);
	}
	return {
		posts: i,
		used: r,
		belts: a,
		beltCount: o
	};
}
// src/kit/store.ts
var yp = .62, bp = .16, xp = .055, Sp = .24, Cp = 40, wp = {
	from: 62,
	to: 80,
	solid: .2
}, Tp = [B.x0, B.x1], Ep = 34, Dp = new F();
async function Op(e, t, n) {
	try {
		let r = await fetch(e, { cache: "no-cache" });
		if (!r.ok) return !1;
		let i = JSON.parse(await r.text());
		return i.triangles === t && typeof i.texelsPerMetre == "number" && Math.abs(i.texelsPerMetre - n) < .02;
	} catch {
		return !1;
	}
}
var kp = {
	w: 1.16,
	h: 1.54,
	depth: .05,
	bottomY: 1.06,
	turn: -.2
}, Ap = {
	w: .86,
	h: .56,
	tilt: -.1
}, jp = {
	w: .56,
	h: .7,
	turn: Math.PI / 4
};
function Mp(e, t) {
	let n = t;
	for (let t = 1; t < e.length; t++) {
		let [r, i] = e[t - 1], [a, o] = e[t], s = Math.hypot(a - r, o - i);
		if (n <= s || t === e.length - 1) {
			let e = s > 0 ? n / s : 0;
			return [r + (a - r) * e, i + (o - i) * e];
		}
		n -= s;
	}
	return e[0];
}
var Np = (e) => e === "serpentine" ? wt : Ct;
function Pp(e) {
	e.flipY = !1, e.colorSpace = Ce, e.generateMipmaps = !1, e.minFilter = M, e.magFilter = M, e.channel = 1, e.needsUpdate = !0;
	for (let t of [
		Ea,
		Da,
		lp
	]) t.aoMap = e, t.aoMapIntensity = 1, t.needsUpdate = !0;
}
function Fp() {
	let e = Fa(88), t = 1.9, n = [];
	return B.rows.forEach((r, i) => {
		let a = B.x1 - B.x0 - 1.6, o = Math.floor(a / t) + +(i === 0), s = -((o - 1) * t) / 2;
		for (let a = 0; a < o; a++) {
			let o = s + a * t;
			n.push({
				x: o,
				y: to(o),
				z: r,
				scale: B.scales[(a + i) % 2],
				yaw: (e() - .5) * .5,
				phase: e() * Math.PI * 2,
				phase2: e() * Math.PI * 2
			});
		}
	}), n;
}
function Ip(e, t, n, i) {
	let a = new x();
	a.name = "store";
	let o = [], s = [], c = (e, t) => {
		e.castShadow = t, e.receiveShadow = !0, a.add(e);
	}, u = Xf();
	c(new N(u.matte, Ea), !0), c(new N(u.satin, Da), !0), c(new N(u.floor, lp), !1);
	let d = new N(u.lines, Xa);
	d.renderOrder = Cp, Za(d), a.add(d);
	let f = !0, p = !1, m = (async () => {
		let e = n.skyLight;
		e && await Op(e.replace(/\.png$/, ".json"), u.triangles, u.lightmapDensity) && f && await new Promise((t) => {
			new tt().load(e, (e) => {
				f ? (Pp(e), p = !0, o.push(() => {
					for (let t of [
						Ea,
						Da,
						lp
					]) t.aoMap === e && (t.aoMap = null, t.needsUpdate = !0);
					e.dispose();
				}), i(), t()) : (e.dispose(), t());
			}, void 0, () => t());
		});
	})(), h = (e, t, n, r, i, o, c, l, u) => {
		let d = As(e, {
			size: i,
			paint: o,
			weight: c,
			spacing: l,
			flat: !0,
			renderOrder: u,
			receiveShadow: !0
		});
		return d.mesh.position.set(t, n, r), a.add(d.mesh), s.push(d), d;
	}, g = I.z1 + R.thickness + (z.lip - .045) / 2, _ = [h("Entrance", dt.centre[0], z.top + .002, g, .3, Pa.color, 600, .06, -10), h("Exit", ft.centre[0], z.top + .002, g, .3, Pa.color, 600, .06, -10)];
	for (let e of bt) h(String(e.id), e.x + .36, Pt.topY + .002, e.z + .52, .4, Ma.color, 700, 0, -10);
	{
		let e = $a, t = new x();
		t.position.set(e.x, e.centreY, e.z), t.rotation.y = e.ry;
		let n = new Ae(1, 1), r = new P({
			color: H(V.inkSoft),
			roughness: .75,
			transparent: !0,
			depthWrite: !1,
			polygonOffset: !0,
			polygonOffsetFactor: -2,
			polygonOffsetUnits: -2
		}), i = -e.width / 2 + .11, s = e.height / 2, c = (a, o, s) => {
			let c = new N(n, r);
			c.position.set(i + o / 2, a, e.thickness / 2 + .002), c.scale.set(o, s, 1), c.renderOrder = -10, t.add(c);
		};
		c(s - .2, .74, .07), c(s - .36, .6, .05);
		for (let e = 0; e < 3; e++) c(s - .68 - e * .235, .92 - e * .12, .06);
		c(-s + .3, .38, .38), a.add(t), o.push(() => {
			n.dispose(), r.dispose();
		});
	}
	let v = null, y = null;
	if (n.festive) {
		let e = Aa(), t = new N(u.fine, e.material);
		t.receiveShadow = !0, t.renderOrder = 30, a.add(t), y = {
			mesh: t,
			look: e,
			primed: !1
		};
		let n = bc("lantern", Fp());
		a.add(n.mesh), v = n.pose;
		let i = new r(Z.width, Z.height, .016), l = ka(new P({
			color: H(V.maroon),
			roughness: .85
		})), d = new N(i, l);
		d.position.set(Z.x, Z.centreY, Z.z), c(d, !0);
		let f = ka(new P({
			vertexColors: !0,
			roughness: .5,
			metalness: 0
		})), p = new N(Fo().bannerTrim, f);
		p.castShadow = !0, a.add(p);
		let m = As("SALE", {
			size: .66,
			paint: Na.color,
			weight: 700,
			spacing: .16
		});
		m.mesh.position.set(Z.x, Z.centreY - .01, Z.z + .011), a.add(m.mesh), s.push(m), o.push(() => {
			n.mesh.dispose(), i.dispose(), l.dispose(), f.dispose(), e.material.dispose();
		});
	}
	let b = bt.map((e) => {
		let t = new N(tp(), Oa);
		return t.position.set(e.x, 0, e.z), c(t, !0), {
			mesh: t,
			out: -1
		};
	}), S = _c(28, 30);
	a.add(S.group);
	let C = /* @__PURE__ */ new Float32Array(28), w = /* @__PURE__ */ new Float32Array(28), T = "line", E = vp(T, Np(T)), D = null, O = 0, k = !1;
	for (let e = 0; e < 28; e++) C[e] = +(e < E.used), w[e] = -.24;
	let A = new P({
		color: ys.ink,
		roughness: .38,
		metalness: 0
	}), ee = new Xe(Pt.lampRadius, 20, 14), j = [
		"open",
		"open",
		"closed"
	], te = bt.map((e, t) => {
		let n = new P({
			color: ys.inkSoft,
			roughness: .35,
			metalness: 0,
			emissive: new l(0, 0, 0)
		}), r = new N(ee, n), [i, o, s] = Ft(t);
		return r.position.set(i, o + .055, s), a.add(r), {
			material: n,
			glow: new l(0, 0, 0),
			level: 0
		};
	}), ne = !1, re = Ss(516, 336), ie = (e, t, n) => {
		let i = new N(new r(e + .05, t + .05, .04), A);
		i.castShadow = !0;
		let s = new he({ map: n }), c = new N(new Ae(e, t), s);
		return c.position.z = .0215, i.add(c), a.add(i), o.push(() => {
			i.geometry.dispose(), c.geometry.dispose(), s.dispose(), n.dispose();
		}), i;
	}, M = ie(Ap.w, Ap.h, re.texture);
	M.position.set(Tt[0], It.postTop + Ap.h / 2 + .03, Tt[1]), M.rotation.x = Ap.tilt;
	let ae = Ss(256, 320), oe = ie(jp.w, jp.h, ae.texture);
	oe.position.set(yt[0], It.postTop + jp.h / 2 + .03, yt[1]), oe.rotation.y = jp.turn;
	let se = Ss(512, 680), ce = new r(kp.w + .05, kp.h + .05, kp.depth), le = new N(ce, A);
	le.position.set(Et[0], kp.bottomY + kp.h / 2, Et[1]), le.rotation.y = kp.turn, le.castShadow = !0;
	let ue = new Ae(kp.w, kp.h), de = new he({ map: se.texture });
	for (let e of [1, -1]) {
		let t = new N(ue, de);
		t.position.z = e * (kp.depth / 2 + .001), e < 0 && (t.rotation.y = Math.PI), le.add(t);
	}
	a.add(le), o.push(() => {
		ce.dispose(), ue.dispose(), de.dispose(), se.texture.dispose();
	});
	let pe = () => {
		Ds(re, bt.map((e, t) => ({
			id: e.id,
			state: j[t] ?? "closed"
		}))), Os(ae, 3, !0), Es(se, "cny"), i();
	};
	pe();
	let me = ws(pe), ge = Object.fromEntries(mt.map((e) => [e, t.create({ rect: pt[e].rect })])), _e = (e, t = T) => {
		let n = Np(t);
		return Array.from({ length: Math.max(0, Math.floor(e)) }, (e, t) => Mp(n, t * St));
	};
	return e.add(a), {
		group: a,
		loaded: m,
		get skyLit() {
			return p;
		},
		zones: ge,
		checkout: {
			setCounters: (e) => {
				j = bt.map((t, n) => e[n] ?? "closed"), pe(), i();
			},
			setQueue: (e) => {
				e !== T && (T = e, D = vp(e, Np(e)), k = !1, i());
			},
			queueSpots: _e,
			spillRect: (e, t = T) => {
				let n = _e(e, t).filter(([e, t]) => t > L.z0 && t < L.z1 + 1 && e > L.x0 && e < L.x1);
				if (n.length === 0) return null;
				let r = n.map((e) => e[0]), i = n.map((e) => e[1]);
				return {
					x0: Math.min(...r) - yp,
					x1: Math.max(...r) + yp,
					z0: L.z0,
					z1: Math.min(Math.max(...i) + yp * .6, L.z1)
				};
			}
		},
		tick: (e, t, n, r) => {
			let i = !1;
			v && v(t);
			let o = r / (2 * Math.tan(n.fov * Math.PI / 360));
			if (y) {
				let { look: t, mesh: r } = y, a = y.primed ? 1 - Math.exp(-6 * Math.min(e, .1)) : 1;
				y.primed = !0, Tp.forEach((e, s) => {
					Dp.set(e, B.postHeight / 2, (B.zNorth + B.zSouth) / 2).applyMatrix4(r.matrixWorld);
					let c = o / Math.max(n.position.distanceTo(Dp), .01), l = 1 - (1 - wp.solid) * fe.smoothstep(c, wp.from, wp.to), u = t.solid.getComponent(s);
					Math.abs(l - u) > .004 && (i = !0), t.solid.setComponent(s, u + (l - u) * a);
				}), t.material.depthWrite = Math.min(t.solid.x, t.solid.y) > .98;
			}
			for (let e of _) Dp.copy(e.mesh.position).applyMatrix4(a.matrixWorld), e.mesh.visible = o / Math.max(n.position.distanceTo(Dp), .01) > Ep;
			let s = 1 - Math.exp(-7 * Math.min(e, .1));
			if (b.forEach((e, t) => {
				let n = +(j[t] === "closed");
				e.out < 0 ? e.out = n : Math.abs(n - e.out) > .004 ? (e.out += (n - e.out) * s, i = !0) : e.out = n, e.mesh.visible = e.out > .02, e.mesh.scale.set(1, Math.max(e.out, .02), 1);
			}), !k) {
				if (D) {
					let t = 0;
					for (let n = 0; n < 28; n++) C[n] = Math.max(C[n] - e / bp, 0), t = Math.max(t, C[n]);
					if (t === 0) {
						E = D, D = null, O = 0;
						let [e, t] = Np(T)[0];
						for (let n = 0; n < 28; n++) {
							let r = Math.hypot(E.posts[n * 2] - e, E.posts[n * 2 + 1] - t), i = 0;
							for (let a = 0; a < E.used; a++) {
								let o = Math.hypot(E.posts[a * 2] - e, E.posts[a * 2 + 1] - t);
								(o < r || o === r && a < n) && i++;
							}
							w[n] = i * xp;
						}
					}
				} else {
					O += e;
					let t = !0;
					for (let e = 0; e < 28; e++) {
						let n = e < E.used ? Math.min(Math.max((O - w[e]) / Sp, 0), 1) : 0;
						C[e] = 1 - (1 - n) * (1 - n) * (1 - n), e < E.used && n < 1 && (t = !1);
					}
					k = t;
				}
				S.set(E.posts, 28, E.belts, E.beltCount, C), i = !0;
			}
			let c = ne ? 1 - Math.exp(-7 * e) : 1;
			return ne = !0, te.forEach((e, n) => {
				let r = j[n], a = r === "open" ? vs.card : r === "opening" ? vs.system : vs.ink, o = r === "open" ? 1 : r === "opening" ? .72 + .28 * Math.sin(t * 4.2) : 0;
				e.glow.lerp(a, c), (Math.abs(o - e.level) > .004 || r === "opening") && (i = !0), e.level += (o - e.level) * c, e.material.emissive.copy(e.glow).multiplyScalar(e.level);
			}), i ? 2 : +!!v;
		},
		dispose: () => {
			f = !1, me(), e.remove(a);
			for (let e of s) e.dispose();
			for (let e of o) e();
			for (let e of Object.values(ge)) e.remove();
			S.group.children.forEach((e) => e.dispose()), ee.dispose(), A.dispose();
			for (let e of te) e.material.dispose();
		}
	};
}
// src/scene/shadowFilter.ts
var Lp = /shadow = \(\s*texture\( shadowMap,[\s\S]*?\) \* 0\.2;/, Rp = "{\n					shadow = 0.0;\n					for ( int ty = 0; ty < 4; ty ++ ) {\n						for ( int tx = 0; tx < 4; tx ++ ) {\n							vec2 tap = vec2( float( tx ), float( ty ) ) - 1.5;\n							float weight = ( 2.0 - abs( tap.x ) ) * ( 2.0 - abs( tap.y ) );\n							shadow += weight * texture( shadowMap, vec3( shadowCoord.xy + tap * radius, shadowCoord.z ) );\n						}\n					}\n					shadow *= 0.0625;\n				}", zp = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap\[ i \][^;]*?\)) : 1\.0;/, Bp = !1;
function Vp(e) {
	if (Bp) return;
	Bp = !0;
	let t = We.shadowmap_pars_fragment;
	Lp.test(t) && (We.shadowmap_pars_fragment = t.replace(Lp, Rp));
	let n = We.lights_fragment_begin, r = `vec3( ${e.r.toFixed(4)}, ${e.g.toFixed(4)}, ${e.b.toFixed(4)} )`;
	zp.test(n) && (We.lights_fragment_begin = n.replace(zp, `directLight.color *= ( directLight.visible && receiveShadow ) ? mix( ${r}, vec3( 1.0 ), $1 ) : vec3( 1.0 );`));
}
// src/kit/studio.ts
var Hp = 260, Up = 70, Wp = 180, Gp = 90, Kp = 2048, qp = 1.2, Jp = 34.26, Yp = .5, Xp = `
varying vec2 vTable;
uniform vec3 uBackdrop;
uniform vec4 uSlab;
float slabContact(vec2 p) {
  vec2 d = abs(p - uSlab.xy) - uSlab.zw;
  float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - ${z.cornerRadius.toFixed(3)};
  return exp(-max(sd, 0.0) / 0.5);
}
`, Zp = `
gl_FragColor.rgb *= 1.0 - 0.3 * slabContact(vTable);
gl_FragColor.rgb = mix(gl_FragColor.rgb, uBackdrop, smoothstep(${Up.toFixed(1)}, ${Wp.toFixed(1)}, length(vTable)));
`, Qp = new F(), $p = new n(), em = new n();
function tm(e, t, n) {
	Vp(Qt), e.shadowMap.enabled = n.shadows, e.shadowMap.type = De;
	let r = U(V.paper);
	t.background = r;
	let i = { value: new st(0, 0, 1, 1) }, a = new P({
		color: H(V.paper, $t),
		roughness: .95,
		metalness: 0
	});
	a.onBeforeCompile = (e) => {
		e.uniforms.uBackdrop = { value: r }, e.uniforms.uSlab = i, e.vertexShader = e.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vTable;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvTable = position.xz;"), e.fragmentShader = e.fragmentShader.replace("#include <common>", `#include <common>\n${Xp}`).replace("#include <dithering_fragment>", `#include <dithering_fragment>\n${Zp}`);
	}, a.customProgramCacheKey = () => "omniflow-kit-table";
	let o = new s(Hp, 96).rotateX(-Math.PI / 2), c = new N(o, a);
	c.position.y = jt, c.receiveShadow = !0, c.name = "table";
	let l = new C(Yt, Xt, Jt), u = new p(Wt, Ut);
	u.position.copy(Ht).multiplyScalar(Gp), u.target.position.set(0, 0, 0), u.castShadow = n.shadows, u.shadow.mapSize.set(Kp, Kp), u.shadow.bias = -2e-4, u.shadow.normalBias = .02, u.shadow.radius = qp;
	let d = new p(qt, Kt);
	return d.position.set(Gt.x * 50, Gt.y * 50, Gt.z * 50), t.add(l, u, u.target, d, c), u.target.updateMatrixWorld(), {
		fit: (e, t) => {
			let n = z.cornerRadius;
			i.value.set((e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2, (e.x1 - e.x0) / 2 - n, (e.z1 - e.z0) / 2 - n), $p.min.set(e.x0 - .5, jt, e.z0 - 2.6), $p.max.set(e.x1 + 2.6, t + Yp, e.z1 + .5);
			let r = u.shadow.camera;
			r.position.copy(u.position), r.lookAt(0, 0, 0), r.updateMatrixWorld(), r.matrixWorldInverse.copy(r.matrixWorld).invert(), em.makeEmpty();
			for (let e = 0; e < 8; e++) Qp.set(e & 1 ? $p.max.x : $p.min.x, e & 2 ? $p.max.y : $p.min.y, e & 4 ? $p.max.z : $p.min.z), em.expandByPoint(Qp.applyMatrix4(r.matrixWorldInverse));
			r.left = em.min.x, r.right = em.max.x, r.bottom = em.min.y, r.top = em.max.y, r.near = -em.max.z - 1, r.far = -em.min.z + 1, r.updateProjectionMatrix(), u.shadow.radius = va(qp * Jp / (e.x1 - e.x0 + 3.1), .6, 3.2), u.shadow.needsUpdate = !0;
		},
		dispose: () => {
			t.remove(l, u, u.target, d, c), o.dispose(), a.dispose(), u.shadow.map?.dispose(), l.dispose(), u.dispose(), d.dispose();
		}
	};
}
// src/kit/zones.ts
var nm = {
	clear: .02,
	building: .065,
	spilling: .08,
	blocked: .1,
	uncertain: 0
}, rm = {
	clear: 0,
	building: 1,
	spilling: 1,
	blocked: 1,
	uncertain: 0
}, im = .004, am = "\n  varying vec2 vPos;\n  void main() {\n    vec4 world = modelMatrix * vec4(position, 1.0);\n    vPos = world.xz;\n    gl_Position = projectionMatrix * viewMatrix * world;\n  }\n", om = `
  uniform vec4 uRect;
  uniform vec3 uColor;
  uniform vec3 uGrey;
  uniform float uUncertain;
  uniform float uWash;
  uniform float uBorder;
  uniform float uHatch;
  uniform float uFrame;
  varying vec2 vPos;

  const float BORDER_M = 0.14;
  const float CORNER_M = 0.02;
  const float HATCH_PERIOD_M = 0.62;
  const float HATCH_STRIPE = 0.34;

  void main() {
    vec2 centre = (uRect.xy + uRect.zw) * 0.5;
    vec2 halfSize = (uRect.zw - uRect.xy) * 0.5;
    vec2 q = abs(vPos - centre) - halfSize + CORNER_M;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - CORNER_M;
    float aa = fwidth(d);
    float inside = 1.0 - smoothstep(-aa, 0.0, d);
    float edge = smoothstep(-BORDER_M - aa, -BORDER_M, d) * inside;

    // Uncertain: the twin's quiet grey hatch, melting into a flat tone where a stripe would be only a few pixels wide.
    float h = (vPos.x + vPos.y) / HATCH_PERIOD_M;
    float hAa = fwidth(h);
    float soft = max(hAa, 0.07);
    float stripe = 1.0 - smoothstep(HATCH_STRIPE * 0.5 - soft * 0.5, HATCH_STRIPE * 0.5 + soft * 0.5, abs(fract(h) - 0.5));
    float hatch = mix(HATCH_STRIPE, stripe, 1.0 - smoothstep(0.1, 0.28, hAa));

    // Obstruction: the twin's footprint hatch, in model metres so the stripes stay put while the frame grows.
    float f = (vPos.x - vPos.y) / 0.3;
    float fAa = fwidth(f);
    float bars = 1.0 - smoothstep(0.2, 0.2 + fAa, abs(fract(f) - 0.5));
    bars = mix(bars, 0.4, smoothstep(0.35, 0.7, fAa));
    float footprint = max(bars * 0.82, 0.2) * uHatch;

    float seenAlpha = max(max(uWash, edge * max(uBorder, uFrame)), footprint);
    float blindAlpha = max(0.05 + hatch * 0.17, edge * 0.95);
    vec3 col = mix(uColor, uGrey, uUncertain);
    float alpha = mix(seenAlpha, blindAlpha, uUncertain) * inside;

    gl_FragColor = vec4(col, alpha);
    if (gl_FragColor.a < 0.004) discard;
    ${xs}
  }
`;
function sm(e) {
	return e === "uncertain" ? vs.uncertain : bs[e];
}
var cm = class {
	parent;
	wake;
	zones = /* @__PURE__ */ new Set();
	geometry = new Ae(1, 1).rotateX(-Math.PI / 2);
	constructor(e, t) {
		this.parent = e, this.wake = t;
	}
	create(e) {
		let t = e.rect, n = e.state ?? "clear", r = e.hatch ?? !1, i = e.frame ?? !1, a = {
			uRect: { value: new st() },
			uColor: { value: new l().copy(sm(n)) },
			uGrey: { value: vs.uncertain },
			uUncertain: { value: 0 },
			uWash: { value: 0 },
			uBorder: { value: 0 },
			uHatch: { value: 0 },
			uFrame: { value: 0 }
		}, o = new Ge({
			vertexShader: am,
			fragmentShader: om,
			uniforms: a,
			transparent: !0,
			depthWrite: !1
		}), s = new N(this.geometry, o), c = (e.layer ?? (r ? "obstruction" : "zone")) === "obstruction";
		s.renderOrder = c ? 3 : 1, s.name = "zone";
		let u = () => {
			s.position.set((t.x0 + t.x1) / 2, c ? gs.obstruction : gs.wash, (t.z0 + t.z1) / 2), s.scale.set(t.x1 - t.x0, 1, t.z1 - t.z0), a.uRect.value.set(t.x0, t.z0, t.x1, t.z1);
		};
		u();
		let d = !1, f = () => [
			+(n === "uncertain"),
			nm[n],
			rm[n],
			r && n !== "uncertain" ? 1 : 0,
			+!!i
		], p = [
			"uUncertain",
			"uWash",
			"uBorder",
			"uHatch",
			"uFrame"
		], m = {
			object: s,
			get state() {
				return n;
			},
			set: (e) => {
				e.state !== void 0 && (n = e.state), e.hatch !== void 0 && (r = e.hatch), e.frame !== void 0 && (i = e.frame), e.rect !== void 0 && (t = e.rect, u()), e.now && (d = !1), this.wake();
			},
			update: (e) => {
				let t = d ? 1 - Math.exp(-7 * e) : 1;
				d = !0;
				let r = f(), i = !1;
				return n !== "uncertain" && a.uColor.value.lerp(sm(n), t), p.forEach((e, n) => {
					let o = a[e];
					o.value += (r[n] - o.value) * t, Math.abs(r[n] - o.value) > im ? i = !0 : o.value = r[n];
				}), s.visible = a.uWash.value + a.uBorder.value + a.uHatch.value + a.uUncertain.value + a.uFrame.value > .001, i;
			},
			remove: () => {
				this.zones.delete(m), this.parent.remove(s), o.dispose(), this.wake();
			},
			dispose: () => o.dispose()
		};
		return this.zones.add(m), this.parent.add(s), this.wake(), m;
	}
	update(e) {
		let t = !1;
		for (let n of this.zones) n.update(e) && (t = !0);
		return t;
	}
	dispose() {
		for (let e of this.zones) this.parent.remove(e.object), e.dispose();
		this.zones.clear(), this.geometry.dispose();
	}
}, lm = {
	x0: -8,
	z0: -5,
	x1: 8,
	z1: 5
}, um = 4, dm = .52, fm = .27, pm = [
	2,
	45,
	180
], mm = 20, hm = 16, gm = .6, _m = .1;
function vm() {
	try {
		let e = document.createElement("canvas").getContext("webgl2");
		return e?.getExtension("WEBGL_lose_context")?.loseContext(), e !== null;
	} catch {
		return !1;
	}
}
var ym = new ot(), bm = new F(), xm = new ke(new F(0, 1, 0), 0), Sm = new Be();
function Cm(e, t = {}) {
	if (!(e instanceof HTMLCanvasElement)) throw new _a("createWorld needs a canvas element");
	let n = t.post !== !1, r = t.store === !0, i = null;
	try {
		i = e.getContext("webgl2", {
			antialias: !n,
			alpha: !1,
			depth: !0,
			stencil: !1,
			powerPreference: "high-performance"
		});
	} catch {
		i = null;
	}
	if (!i) throw new _a("this browser gave no WebGL 2 context");
	let a;
	try {
		a = new ut({
			canvas: e,
			context: i
		});
	} catch (e) {
		throw new _a(`the renderer could not start (${e instanceof Error ? e.message : String(e)})`);
	}
	a.info.autoReset = !1, n || (a.toneMapping = Se);
	let o = new Ue(), s = new Oe(24, 1, 1.5, 520), c = new x();
	c.name = "model", o.add(c);
	let l = !1, u = !1, d = !0, f = !0, p = 0, m = () => {
		f = !0, we();
	}, h = t.ground ?? lm, g = r ? { ...Mt } : Xs(h), _ = r ? B.postHeight : t.height ?? 2.4, v = tm(a, o, { shadows: t.shadows !== !1 });
	v.fit(g, _);
	let y = new cm(c, m), b = xc(c, m), S = null, C = [];
	if (r) S = Ip(c, y, {
		festive: !0,
		skyLight: t.skyLight === !1 ? null : typeof t.skyLight == "string" ? t.skyLight : `${ha}sky.png`
	}, m);
	else {
		let e = Qs(g), n = rc(h, t.bands ?? []);
		c.add(e, n);
		for (let t of [e, n]) C.push({ dispose: () => {
			t.removeFromParent(), t.geometry.dispose();
		} });
	}
	let w = {
		width: 0,
		height: 0
	}, T = [], E = new md(e, c, m), D = t.avoid ?? "[data-panel]", O = /* @__PURE__ */ new Set(), k = () => {
		let t = e.getBoundingClientRect(), n = typeof D == "string" ? Array.from(document.querySelectorAll(D)) : Array.from(D), r = [];
		for (let i of n) {
			if (E.layer.contains(i) || i === e) continue;
			O.has(i) || (O.add(i), ae?.observe(i));
			let n = i.getBoundingClientRect();
			if (n.width === 0 || n.height === 0) continue;
			let a = {
				left: n.left - t.left,
				top: n.top - t.top,
				right: n.right - t.left,
				bottom: n.bottom - t.top
			};
			a.right <= 0 || a.bottom <= 0 || a.left >= t.width || a.top >= t.height || r.push(a);
		}
		let i = r.length === T.length && r.every((e, t) => {
			let n = T[t];
			return Math.abs(n.left - e.left) < .5 && Math.abs(n.top - e.top) < .5 && Math.abs(n.right - e.right) < .5 && Math.abs(n.bottom - e.bottom) < .5;
		});
		return T = r, !i;
	}, A = If({
		camera: s,
		dom: e,
		store: r,
		slab: g,
		height: _,
		orbit: t.orbit !== !1,
		size: () => w,
		clear: () => ({
			bounds: {
				left: mm,
				top: mm,
				right: w.width - mm,
				bottom: w.height - mm
			},
			blocks: T.map((e) => ({
				left: e.left - hm,
				top: e.top - hm,
				right: e.right + hm,
				bottom: e.bottom + hm
			}))
		}),
		wake: m
	}), ee = typeof navigator < "u" && navigator.webdriver === !0, j = t.pixelRatio === void 0 ? new ta(window.devicePixelRatio || 1) : null, te = t.pixelRatio ?? j?.ratio ?? 1, ne = n ? new Hi({
		samples: um,
		focus: dm,
		band: fm
	}) : null, re = a.extensions.has("KHR_parallel_shader_compile"), ie = () => {
		let t = e.clientWidth, n = e.clientHeight;
		return t === w.width && n === w.height && a.getPixelRatio() === te || (w.width = t, w.height = n, E.fit(e), t === 0 || n === 0) ? !1 : (a.setPixelRatio(te), a.setSize(t, n, !1), s.aspect = t / n, s.updateProjectionMatrix(), !0);
	}, M = () => {
		let e = ie(), t = k();
		(e || t) && (A.recompose(), E.nudge()), m();
	}, ae = typeof ResizeObserver > "u" ? null : new ResizeObserver(() => M());
	ae?.observe(e), window.addEventListener("resize", M);
	let oe = () => {
		E.count > 0 && k() && m();
	};
	window.addEventListener("scroll", oe, { passive: !0 });
	let se = typeof IntersectionObserver > "u" ? null : new IntersectionObserver((e) => {
		d = e[e.length - 1].isIntersecting, d && m();
	});
	se?.observe(e);
	let ce = (e) => {
		e.preventDefault(), u = !0;
	}, le = () => {
		u = !1, m();
	};
	e.addEventListener("webglcontextlost", ce), e.addEventListener("webglcontextrestored", le), ie(), k(), A.flyTo(t.view ?? "overview", { immediate: !0 });
	let ue = /* @__PURE__ */ new Set(), de = /* @__PURE__ */ new Set(), fe = [], pe = /* @__PURE__ */ new Set(), me = (e) => {
		let t = e.then(() => void 0, () => void 0);
		pe.add(t), t.then(() => pe.delete(t));
	};
	S && me(S.loaded), typeof document < "u" && document.fonts && me(document.fonts.ready);
	let N = 0, he = 0, ge = 0, _e = 0, P = 0, ve = !1, ye = !0, be = 0, xe = () => void 0, Ce = new Promise((e) => {
		xe = e;
	});
	function we() {
		!l && p === 0 && d && (p = requestAnimationFrame(Te));
	}
	function Te(e) {
		if (p = 0, l) return;
		let n = ye ? 1 / 60 : Math.min((e - ge) / 1e3, _m);
		if (ge = e, ye = !0, u || w.width === 0 || w.height === 0) {
			ie();
			return;
		}
		let r = ba(), i = t.ambient !== !1 && !r, c = f;
		f = !1, (i || c) && (he += n);
		for (let e of de) e(n, he) === !0 && (c = !0);
		A.update(n) && (c = !0), y.update(r ? 10 : n) && (c = !0);
		let d = b.tick(he);
		if (S) {
			let e = S.tick(r ? 10 : n, he, s, w.height);
			e === 2 ? c = !0 : e === 1 && (d = !0);
		}
		be = 0;
		for (let e of ue) e.tick(he) && (d = !0), be += e.spotCount;
		if (i || (d = !1), !c && d && P <= 0 && (_e++, _e % 2 == 1)) {
			ve = !1, ye = !1, we();
			return;
		}
		o.updateMatrixWorld(), s.updateMatrixWorld();
		let m = ma(s, N, e);
		if (E.update(s, w, m, T, ue) && (P = gm), m !== "rest" && (c = !0), a.info.reset(), ne ? (re && pm.includes(N) && ne.precompile(a, o, s), ne.render(a, o, s, A.tiltShift)) : a.render(o, s), N++, N === 1 && xe(), fe.length > 0) for (let e of fe.splice(0)) e();
		j && (ee || ve && c) && (j.frame(n, ee), j.ratio !== te && (te = j.ratio, ie(), f = !0)), P > 0 && (P -= n, c = !0), ve = c, (c || f || d) && (ye = !1, we());
	}
	let Ee = {
		canvas: e,
		renderer: a,
		scene: o,
		camera: s,
		root: c,
		slab: g,
		ready: Ce,
		view: A,
		store: S,
		parts: b,
		crowd: (e = {}) => {
			let n = mi(t.figures ?? ha);
			me(n);
			let r = xa(e, () => he, m, (e) => {
				ue.delete(e), m();
			});
			return c.add(r.object), ue.add(r), me(r.whenReady), m(), r;
		},
		zone: (e) => y.create(e),
		pin: (e, t, n) => E.create(e, t, n),
		onFrame: (e) => (de.add(e), m(), () => {
			de.delete(e);
		}),
		invalidate: m,
		relayout: M,
		settled: async () => {
			for (await Ce; pe.size > 0;) await Promise.all([...pe]);
			await new Promise((e) => {
				fe.push(e), m(), d || e();
			});
		},
		project: (e) => {
			bm.set(e[0], e[1], e[2]).applyMatrix4(c.matrixWorld).project(s);
			let t = (bm.x * .5 + .5) * w.width, n = (-bm.y * .5 + .5) * w.height;
			return {
				x: t,
				y: n,
				visible: bm.z > -1 && bm.z < 1 && t >= 0 && n >= 0 && t <= w.width && n <= w.height
			};
		},
		floorAt: (t, n) => {
			let r = e.getBoundingClientRect();
			if (r.width === 0 || r.height === 0) return null;
			ym.set((t - r.left) / r.width * 2 - 1, -((n - r.top) / r.height) * 2 + 1), s.updateMatrixWorld(), Sm.setFromCamera(ym, s);
			let i = Sm.ray.intersectPlane(xm, bm);
			return i ? [i.x, i.z] : null;
		},
		check: () => ({
			webgl: !u && !a.getContext().isContextLost(),
			frames: N,
			calls: a.info.render.calls,
			triangles: a.info.render.triangles,
			figures: be,
			pinsShown: E.shown,
			pins: E.count,
			skyLight: S?.skyLit ?? !1,
			pixelRatio: a.getPixelRatio(),
			asleep: p === 0,
			lost: u
		}),
		dispose: () => {
			if (!l) {
				l = !0, p !== 0 && cancelAnimationFrame(p), p = 0, ae?.disconnect(), se?.disconnect(), window.removeEventListener("resize", M), window.removeEventListener("scroll", oe), e.removeEventListener("webglcontextlost", ce), e.removeEventListener("webglcontextrestored", le), de.clear();
				for (let e of fe.splice(0)) e();
				E.dispose();
				for (let e of ue) e.dispose();
				ue.clear(), A.dispose(), S?.dispose(), b.dispose(), y.dispose();
				for (let e of C) e.dispose();
				v.dispose(), ne?.dispose(), a.dispose();
			}
		}
	};
	return we(), Ee;
}
// src/kit/index.ts
var wm = "2.0.0";
export { bt as COUNTERS, dt as ENTRANCE, ft as EXIT, Mf as PLAN_ELEVATION_DEG, Ct as QUEUE_PATH_LINE, wt as QUEUE_PATH_SERPENTINE, St as QUEUE_SPACING_M, ht as RACKS, Dn as SHOPPER_OUTFITS, ga as STATES, I as STORE, wm as VERSION, L as WALKWAY, _a as WorldUnavailable, pt as ZONES, mt as ZONE_ORDER, V as color, Cm as createWorld, Sc as paintFor, zt as stateColor, Af as tiles, J as tone, vm as webglAvailable };

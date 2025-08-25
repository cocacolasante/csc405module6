let gl;
let program;
let canvas;

let positionBuffer;
let normalBuffer;
let indexBuffer;

let modelViewMatrix = mat4.create();
let projectionMatrix = mat4.create();
let normalMatrix = mat4.create();

let rotation = { x: 0, y: 0 };
let zoom = 3.0;
let isDragging = false;
let lastMousePos = { x: 0, y: 0 };
let autoRotateAngle = 0;

let positions = [];
let normals = [];
let indices = [];

function vec4(x, y, z, w) {
    return [x, y, z, w];
}

function vec3(x, y, z) {
    return [x, y, z];
}

function mix(a, b, t) {
    return [
        a[0] * (1 - t) + b[0] * t,
        a[1] * (1 - t) + b[1] * t,
        a[2] * (1 - t) + b[2] * t,
        a[3] * (1 - t) + b[3] * t
    ];
}

function normalize(v, isVec4 = false) {
    let len;
    if (isVec4) {
        len = Math.sqrt(v[0]*v[0] + v[1]*v[1] + v[2]*v[2]);
        return [v[0]/len, v[1]/len, v[2]/len, v[3]];
    } else {
        len = Math.sqrt(v[0]*v[0] + v[1]*v[1] + v[2]*v[2]);
        return [v[0]/len, v[1]/len, v[2]/len];
    }
}


function triangle(a, b, c) {

    positions.push(a[0], a[1], a[2]);
    positions.push(b[0], b[1], b[2]);
    positions.push(c[0], c[1], c[2]);
    
    let normalA = normalize([a[0], a[1], a[2]]);
    let normalB = normalize([b[0], b[1], b[2]]);
    let normalC = normalize([c[0], c[1], c[2]]);
    
    normals.push(normalA[0], normalA[1], normalA[2]);
    normals.push(normalB[0], normalB[1], normalB[2]);
    normals.push(normalC[0], normalC[1], normalC[2]);
    

    let baseIndex = (positions.length / 3) - 3;
    indices.push(baseIndex, baseIndex + 1, baseIndex + 2);
}

function divideTriangle(a, b, c, count) {
    if (count > 0) {
        let ab = normalize(mix(a, b, 0.5), true);
        let ac = normalize(mix(a, c, 0.5), true);
        let bc = normalize(mix(b, c, 0.5), true);
        
        divideTriangle(a, ab, ac, count - 1);
        divideTriangle(ab, b, bc, count - 1);
        divideTriangle(bc, c, ac, count - 1);
        divideTriangle(ab, bc, ac, count - 1);
    } else {
        triangle(a, b, c);
    }
}

function tetrahedron(a, b, c, d, n) {
    divideTriangle(a, b, c, n);
    divideTriangle(d, c, b, n);
    divideTriangle(a, d, b, n);
    divideTriangle(a, c, d, n);
}

function generateSphere(subdivisions) {
    positions = [];
    normals = [];
    indices = [];
    
    // init vertices
    let va = vec4(0.0, 0.0, -1.0, 1);
    let vb = vec4(0.0, 0.942809, 0.333333, 1);
    let vc = vec4(-0.816497, -0.471405, 0.333333, 1);
    let vd = vec4(0.816497, -0.471405, 0.333333, 1);
    
    tetrahedron(va, vb, vc, vd, subdivisions);
    
}

// webgl init
function initGL() {
    canvas = document.getElementById('canvas');
    gl = canvas.getContext('webgl');
    
    if (!gl) {
        alert('WebGL not supported');
        return false;
    }
    
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.1, 0.1, 0.1, 1.0);
    gl.enable(gl.DEPTH_TEST);
    
    return true;
}

function createShader(type, source) {
    let shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    
    return shader;
}

function initShaders() {
    let vertexShaderSource = document.getElementById('vertex-shader').textContent;
    let fragmentShaderSource = document.getElementById('fragment-shader').textContent;
    
    let vertexShader = createShader(gl.VERTEX_SHADER, vertexShaderSource);
    let fragmentShader = createShader(gl.FRAGMENT_SHADER, fragmentShaderSource);
    
    program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Program link error:', gl.getProgramInfoLog(program));
        return false;
    }
    
    gl.useProgram(program);
    
    program.vPosition = gl.getAttribLocation(program, 'vPosition');
    program.vNormal = gl.getAttribLocation(program, 'vNormal');
    
    program.uModelViewMatrix = gl.getUniformLocation(program, 'uModelViewMatrix');
    program.uProjectionMatrix = gl.getUniformLocation(program, 'uProjectionMatrix');
    program.uNormalMatrix = gl.getUniformLocation(program, 'uNormalMatrix');
    program.uLightPosition = gl.getUniformLocation(program, 'uLightPosition');
    program.uAmbientColor = gl.getUniformLocation(program, 'uAmbientColor');
    program.uDiffuseColor = gl.getUniformLocation(program, 'uDiffuseColor');
    program.uSpecularColor = gl.getUniformLocation(program, 'uSpecularColor');
    program.uShininess = gl.getUniformLocation(program, 'uShininess');
    program.uWireframe = gl.getUniformLocation(program, 'uWireframe');
    
    return true;
}

function initBuffers() {
    positionBuffer = gl.createBuffer();
    normalBuffer = gl.createBuffer();
    indexBuffer = gl.createBuffer();
}

function updateBuffers() {

    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
    
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
}

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    mat4.identity(modelViewMatrix);
    mat4.translate(modelViewMatrix, modelViewMatrix, [0, 0, -zoom]);
    
    autoRotateAngle += 0.01;
    mat4.rotateY(modelViewMatrix, modelViewMatrix, autoRotateAngle);
    
    mat4.rotateX(modelViewMatrix, modelViewMatrix, rotation.x);
    mat4.rotateY(modelViewMatrix, modelViewMatrix, rotation.y);
    
    mat4.perspective(projectionMatrix, Math.PI / 4, canvas.width / canvas.height, 0.1, 100.0);
    
    mat4.invert(normalMatrix, modelViewMatrix);
    mat4.transpose(normalMatrix, normalMatrix);
    
    
    gl.uniformMatrix4fv(program.uModelViewMatrix, false, modelViewMatrix);
    gl.uniformMatrix4fv(program.uProjectionMatrix, false, projectionMatrix);
    gl.uniformMatrix4fv(program.uNormalMatrix, false, normalMatrix);
    
    gl.uniform3fv(program.uLightPosition, [2.0, 2.0, 2.0]);
    gl.uniform3fv(program.uAmbientColor, [0.2, 0.2, 0.3]);
    gl.uniform3fv(program.uDiffuseColor, [0.6, 0.8, 1.0]);
    gl.uniform3fv(program.uSpecularColor, [1.0, 1.0, 1.0]);
    gl.uniform1f(program.uShininess, 32.0);
    gl.uniform1i(program.uWireframe, false);
    
    
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.enableVertexAttribArray(program.vPosition);
    gl.vertexAttribPointer(program.vPosition, 3, gl.FLOAT, false, 0, 0);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.enableVertexAttribArray(program.vNormal);
    gl.vertexAttribPointer(program.vNormal, 3, gl.FLOAT, false, 0, 0);
    
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    
    // Render
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    
    requestAnimationFrame(render);
}


function setupEventHandlers() {

    let subdivisionSlider = document.getElementById('subdivisions');
    let subdivisionValue = document.getElementById('subdivisionValue');
    
    subdivisionSlider.addEventListener('input', function() {
        subdivisionValue.textContent = this.value;
        generateSphere(parseInt(this.value));
        updateBuffers();
    });
    
    // Mouse controls
    canvas.addEventListener('mousedown', function(e) {
        isDragging = true;
        lastMousePos.x = e.clientX;
        lastMousePos.y = e.clientY;
    });
    
    canvas.addEventListener('mousemove', function(e) {
        if (isDragging) {
            let deltaX = e.clientX - lastMousePos.x;
            let deltaY = e.clientY - lastMousePos.y;
            
            rotation.y += deltaX * 0.01;
            rotation.x += deltaY * 0.01;
            
            lastMousePos.x = e.clientX;
            lastMousePos.y = e.clientY;
        }
    });
    
    canvas.addEventListener('mouseup', function() {
        isDragging = false;
    });
    
    canvas.addEventListener('mouseleave', function() {
        isDragging = false;
    });
    

    canvas.addEventListener('wheel', function(e) {
        e.preventDefault();
        zoom += e.deltaY * 0.01;
        zoom = Math.max(1.0, Math.min(10.0, zoom));
    });
}

// init application everything
function init() {
    if (!initGL()) return;
    if (!initShaders()) return;
    
    initBuffers();
    generateSphere(3);
    updateBuffers();
    setupEventHandlers();
    
    render();
}

window.onload = init;

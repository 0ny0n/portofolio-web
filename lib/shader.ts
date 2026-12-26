const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;
/** From KHR_parallel_shader_compile, which TypeScript doesn't know. */
const COMPLETION_STATUS = 0x91b1;
const POLL_MS = 60;

export type Shader = {
  gl: WebGL2RenderingContext;
  /** Makes this the shader that draws, when several share one canvas. */
  use: () => void;
  uniform: (name: string) => WebGLUniformLocation | null;
  draw: () => void;
  dispose: () => void;
};

/** Browsers do the work behind these calls in the background. */
function startProgram(gl: WebGL2RenderingContext, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) continue;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
}

/** Waits until the program is done, and freezes the page for that long. */
function finishProgram(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
): Shader | null {
  const isLinked = gl.getProgramParameter(program, gl.LINK_STATUS);
  for (const shader of gl.getAttachedShaders(program) ?? []) {
    if (!isLinked) console.error("Shader:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
  }
  if (!isLinked) return null;

  const { canvas } = gl;
  const locations = new Map<string, WebGLUniformLocation | null>();
  return {
    gl,
    use() {
      gl.useProgram(program);
    },
    uniform(name) {
      if (!locations.has(name)) {
        locations.set(name, gl.getUniformLocation(program, name));
      }
      return locations.get(name) ?? null;
    },
    draw() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteProgram(program);
    },
  };
}

/** Draws one fragment shader over a whole canvas. Null when WebGL2 is missing. */
export function createShader(
  canvas: HTMLCanvasElement,
  fragment: string,
  options?: WebGLContextAttributes,
): Shader | null {
  const gl = canvas.getContext("webgl2", { antialias: false, ...options });
  const shader = gl && finishProgram(gl, startProgram(gl, fragment));
  shader?.use();
  return shader;
}

/** The same for big shaders, without freezing the page while they get ready. */
export async function createShaderLater(
  gl: WebGL2RenderingContext,
  fragment: string,
): Promise<Shader | null> {
  const canTell = gl.getExtension("KHR_parallel_shader_compile") !== null;
  const program = startProgram(gl, fragment);
  while (canTell && !gl.getProgramParameter(program, COMPLETION_STATUS)) {
    if (gl.isContextLost()) return null;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  return finishProgram(gl, program);
}

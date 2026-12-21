"""Blender 모델링 공용 도구 (Blender 5.x, bpy)."""
import sys, os
if os.environ.get("BL_NUMPY"): sys.path.insert(0, os.environ["BL_NUMPY"])   # 번들 numpy 가 OS 와 안 맞을 때 대신 쓸 경로
import bpy, bmesh, math
from mathutils import Vector, Matrix, Quaternion

MATS = {}
PARTS = []          # 구워 합칠 고정 부품


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear(); PARTS.clear()


def paint(name, rgb, rough=0.6, metal=0.0, panel=0.0, streak=0.0, mottle=0.06, pitch=(2.4, 2.4, 1.9)):
    """도장 재질: 판 이음선 · 물때 줄무늬 · 얼룩을 절차적으로 만든다(나중에 텍스처로 굽는다)."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    m['rough'] = rough; m['metal'] = metal
    co = N.new('ShaderNodeTexCoord').outputs['Object']

    def math_(op, a, c=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, c)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]

    def noise(scale, detail=4):
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; L.new(co, mp.inputs[0])
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = detail
        L.new(mp.outputs[0], n.inputs['Vector']); return n.outputs[0]

    k = math_('ADD', 1 - mottle, math_('MULTIPLY', noise((.5, .5, .5)), 2 * mottle))
    if streak:
        s = math_('MAXIMUM', math_('SUBTRACT', noise((2.2, 2.2, .12), 6), .52), 0.0)
        k = math_('MULTIPLY', k, math_('SUBTRACT', 1.0, math_('MULTIPLY', s, streak * 5)))
    if panel:
        sep = N.new('ShaderNodeSeparateXYZ'); L.new(co, sep.inputs[0])
        for ax, p in ((0, pitch[0]), (2, pitch[2])):
            f = math_('FRACT', math_('ADD', math_('DIVIDE', sep.outputs[ax], p), 100.37))
            line = math_('LESS_THAN', f, .028 / p)
            k = math_('MULTIPLY', k, math_('SUBTRACT', 1.0, math_('MULTIPLY', line, panel)))
    mix = N.new('ShaderNodeVectorMath'); mix.operation = 'SCALE'
    mix.inputs[0].default_value = rgb; L.new(k, mix.inputs['Scale'])
    L.new(mix.outputs[0], b.inputs['Base Color'])
    MATS[name] = m
    return m


def plain(name, rgb, rough=.5, metal=0., emit=None, alpha=1.):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    MATS[name] = m
    return m


def mesh(verts, faces, mat, name='p', smooth=None, bevel=0., bake=True, segs=1):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(20)]
        bmesh.ops.bevel(bm, geom=ed, offset=bevel, segments=segs, affect='EDGES', profile=.5, clamp_overlap=True)
    ang = math.radians(smooth if smooth is not None else 28)
    for f in bm.faces: f.smooth = True
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < ang
    bm.to_mesh(me); bm.free()
    me.materials.append(MATS[mat])
    if bake: PARTS.append(ob)
    return ob


def loft(sections, mat, caps=True, closed=True, **kw):
    """같은 꼭짓점 수의 단면들을 잇는다."""
    n = len(sections[0]); V = [p for s in sections for p in s]; F = []
    for i in range(len(sections) - 1):
        for j in range(n if closed else n - 1):
            a, b = i * n + j, i * n + (j + 1) % n
            F.append((a, b, b + n, a + n))
    if caps:
        F.append(tuple(range(n - 1, -1, -1))); F.append(tuple(range(len(V) - n, len(V))))
    return mesh(V, F, mat, **kw)


def box(c, s, mat, rot=None, bevel=.02, **kw):
    x, y, z = (v / 2 for v in s); M = Matrix.Translation(c) @ (rot.to_matrix().to_4x4() if rot else Matrix())
    V = [M @ Vector((sx * x, sy * y, sz * z)) for sz in (-1, 1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return mesh(V, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat, bevel=bevel, **kw)


def frustum(b, t, mat, bevel=.04, **kw):
    """b/t = (x0, x1, 반폭, z)"""
    f = lambda q: [(q[0], -q[2], q[3]), (q[1], -q[2], q[3]), (q[1], q[2], q[3]), (q[0], q[2], q[3])]
    return loft([f(b), f(t)], mat, bevel=bevel, **kw)


def tube(p0, p1, r, mat, r1=None, n=12, **kw):
    p0, p1 = Vector(p0), Vector(p1); q = (p1 - p0).to_track_quat('Z', 'Y'); r1 = r if r1 is None else r1
    ring = lambda p, rr: [p + q @ Vector((rr * math.cos(2 * math.pi * i / n), rr * math.sin(2 * math.pi * i / n), 0)) for i in range(n)]
    return loft([ring(p0, r), ring(p1, r1)], mat, **kw)


def path(pts, r, mat, n=8, **kw):
    """꺾이거나 굽은 관."""
    pts = [Vector(p) for p in pts]; S = []
    up = Vector((0, 1, 0)) if abs((pts[1] - pts[0]).normalized().y) < .9 else Vector((1, 0, 0))
    for i, p in enumerate(pts):
        d = ((pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])).normalized()
        a = (up - d * up.dot(d)).normalized(); b = d.cross(a)
        S.append([p + r * (a * math.cos(2 * math.pi * k / n) + b * math.sin(2 * math.pi * k / n)) for k in range(n)])
    return loft(S, mat, smooth=50, **kw)


def revolve(c, prof, mat, n=28, axis=None, smooth=40, **kw):
    """prof = [(r, h), ...] 를 axis 둘레로 돌린다."""
    q = Vector(axis).to_track_quat('Z', 'Y') if axis else Quaternion()
    c = Vector(c)
    S = [[c + q @ Vector((max(r, 1e-4) * math.cos(2 * math.pi * i / n), max(r, 1e-4) * math.sin(2 * math.pi * i / n), h)) for i in range(n)] for r, h in prof]
    return loft(S, mat, smooth=smooth, **kw)


def dome(c, r, h, mat, ped=.6, pedr=.35, pmat=None):
    """받침대 위 레이돔(원통 + 반구)."""
    x, y, z = c
    tube((x, y, z), (x, y, z + ped), pedr * r * 1.3, pmat or mat, r1=pedr * r)
    pr = [(r * .72, 0), (r * .95, r * .12), (r, r * .3), (r, h - r)] + [(r * math.cos(a), h - r + r * math.sin(a)) for a in [math.pi / 2 * i / 8 for i in range(1, 9)]]
    revolve((x, y, z + ped), pr, mat)


def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name
    return o


def setup_cycles(samples=32):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples
    sc.cycles.device = 'CPU'      # Metal 커널 컴파일이 멈추는 경우가 있어 CPU 로 고정
    sc.render.use_persistent_data = True
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = 6


def bake(ob, size, out, uv=True, ao=True, color=True, ao_dist=6., margin=.0015, ao_size=None):
    """절차 재질 → 바탕색 · AO 텍스처. 유리·발광 재질은 부르기 전에 따로 떼어 둔다."""
    sc = bpy.context.scene
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    if uv:
        ob.data.uv_layers.new(name='UV')
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0, correct_aspect=True, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
    imgs = {}
    for kind, on, sz in (('color', color, size), ('ao', ao, ao_size or size // 2)):
        if not on: continue
        im = bpy.data.images.new(f'{ob.name}_{kind}', sz, sz, alpha=False)
        if kind == 'ao': im.colorspace_settings.name = 'Non-Color'
        for s in ob.material_slots:
            nt = s.material.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; nt.nodes.active = n
        sc.world.light_settings.distance = ao_dist
        if kind == 'color':
            sc.cycles.samples = 1
            sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = False; sc.render.bake.use_pass_color = True
            bpy.ops.object.bake(type='DIFFUSE', margin=6)
        else:
            sc.cycles.samples = 24
            bpy.ops.object.bake(type='AO', margin=6)
        im.filepath_raw = os.path.join(out, f'{ob.name}_{kind}.png'); im.file_format = 'PNG'; im.save(); imgs[kind] = im
    return imgs


def baked_material(ob, imgs, rough, metal=0.):
    m = bpy.data.materials.new(ob.name + '_mat'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if 'color' in imgs:
        t = N.new('ShaderNodeTexImage'); t.image = imgs['color']; nt.links.new(t.outputs[0], b.inputs['Base Color'])
    if 'ao' in imgs:
        g = bpy.data.node_groups.get('glTF Material Output')
        if not g:
            g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
            g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
        gn = N.new('ShaderNodeGroup'); gn.node_tree = g
        t = N.new('ShaderNodeTexImage'); t.image = imgs['ao']
        s = N.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs[0], s.inputs[0]); nt.links.new(s.outputs[0], gn.inputs['Occlusion'])
    ob.data.materials.clear(); ob.data.materials.append(m)
    for p in ob.data.polygons: p.material_index = 0
    return m


def export(path_, quality=88):
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=path_[:-4] + '.blend')
    bpy.ops.export_scene.gltf(filepath=path_, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=quality,
                              export_apply=True, export_yup=True, export_animations=False, export_tangents=False)


def preview(path_, cam, target, lens=50, size=(960, 550), samples=12):
    sc = bpy.context.scene
    c = bpy.data.objects.get('cam') or bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    if c.name not in sc.collection.objects: sc.collection.objects.link(c)
    c.location = cam; c.rotation_euler = (Vector(target) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = lens; c.data.clip_end = 2000
    sc.camera = c
    if not bpy.data.objects.get('sun'):
        s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.data.energy = 3.2; s.data.angle = .02
        s.rotation_euler = (math.radians(48), math.radians(8), math.radians(35)); sc.collection.objects.link(s)
        sc.world.use_nodes = True
        bg = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.5, .62, .78, 1); bg.inputs[1].default_value = .75
    sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = size; sc.render.filepath = path_; sc.view_settings.view_transform = 'AgX'
    bpy.ops.render.render(write_still=True)

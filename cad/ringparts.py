"""Ring, traveller and spindle for the ring frame. Millimetres, +Z up.

Only the 38 mm ring bore comes from a source; the other sizes are chosen to
look right and are marked "simplified" in src/data/ringframe.json.
"""
import build123d as bd
from cad import model

FLANGE_R = 20.6  # centre of the flange, where the traveller sits
FLANGE_Z = 9.2


@model
def ring():
    """Origin on the ring axis, at the foot of the ring."""
    pts = [(20, 0), (24, 0), (24, 3), (21.3, 3), (21.3, 7.6), (22.2, 8.4), (22.2, 9.4),
           (21.6, 10), (19.6, 10), (19, 9.4), (19, 8.4), (19.9, 7.6)]
    face = bd.make_face(bd.Plane.XZ * bd.Polyline(*pts, close=True))
    body = bd.revolve(face, axis=bd.Axis.Z)
    body.label = "ring"
    body.color = "#b9c0c8"
    return body


@model
def traveller():
    """A C of wire hooked over the flange. Origin at the flange centre, X radial."""
    path = bd.Plane.XZ * bd.CenterArc((0, 0), 2.2, -50, 280)
    section = bd.Plane(origin=path @ 0, z_dir=path % 0) * bd.Circle(0.35)
    body = bd.sweep(section, path=path)
    body.label = "traveller"
    body.color = "#e0a030"
    return body


@model
def spindle():
    """Origin at the top of the spindle rail. Blade and wharve turn; the bolster does not."""
    def turned(label, color, pts):
        part = bd.revolve(bd.make_face(bd.Plane.XZ * bd.Polyline(*pts, close=True)), axis=bd.Axis.Z)
        part.label = label
        part.color = color
        return part

    blade = turned("blade", "#d5dae0", [
        (0, 46), (6, 46), (6, 60), (4.8, 64), (3.4, 236), (2, 242), (0, 242)])
    wharve = turned("wharve", "#8d99a6", [
        (0, 25), (12, 25), (12, 27.5), (10, 29), (10, 42), (12, 43.5), (12, 46), (0, 46)])
    bolster = turned("bolster", "#59636e", [
        (0, -70), (9, -70), (12, -64), (12, 0), (19, 0), (19, 4), (8, 5), (7, 24), (0, 24)])
    return bd.Compound(label="spindle", children=[blade, wharve, bolster])


if __name__ == "__main__":
    for part, name in ((ring, "ring"), (traveller, "traveller"), (spindle, "spindle")):
        part().export(f"public/models/{name}.glb")

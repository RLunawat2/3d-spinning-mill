"""Upper and lower nipper of one combing head. Millimetres, +Z up, X along the machine.

Forward (towards the detaching rollers) is -Y, so it becomes +Z in the GLB.
Origin: middle of the gripping line at the nose. Only the 300 mm lap width comes
from a source; the profile is chosen to look right.
"""
import build123d as bd
from cad import model

WIDTH = 304
PIVOT = (-50, 42)  # forward, up: the upper nipper swings about this line


def bar(points, width):
    """Extrude a (forward, up) outline along X, centred."""
    face = bd.make_face(bd.Plane.YZ * bd.Polyline(*[(-f, u) for f, u in points], close=True))
    return bd.extrude(face, amount=width / 2, both=True)


@model
def nippers():
    lower = bar([(-78, -2), (-78, -11), (-32, -10), (-9, -6), (-1.8, -4.6), (0, -3), (0, -0.8), (-1.2, 0),
                 (-12, 1.2), (-32, 0.4)], WIDTH)
    lugs = [bd.Pos(x, 66, 0) * bd.Box(9, 24, 34) for x in (-WIDTH / 2 + 4.5, WIDTH / 2 - 4.5)]
    lower = lower + lugs
    lower.label = "lower"
    lower.color = "#aeb7bf"

    upper = bar([(0, 0.3), (1.6, 1.4), (1.6, 7), (-3, 13), (-14, 25), (-30, 39), (-46, 49), (-56, 47), (-56, 38),
                 (-40, 30), (-22, 16), (-8, 5), (-3.5, 1)], WIDTH)
    for i in range(5):  # openings between ribs, behind the blade
        upper -= bd.Pos((i - 2) * 58, 32, 32) * bd.Box(46, 20, 40)
    f, u = PIVOT
    upper -= bd.Pos(0, -f, u) * bd.Rot(0, 90, 0) * bd.Cylinder(3.5, WIDTH + 2)
    upper.label = "upper"
    upper.color = "#d08a3a"
    return bd.Compound(label="nippers", children=[lower, upper])


if __name__ == "__main__":
    nippers().export("public/models/nippers.glb")

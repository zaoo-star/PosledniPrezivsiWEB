"""Role obyvatel. Doplňky se hýbou se stejnou kostrou jako výbava hráče."""
from clovek import Mesh, assets, sin, cos, pi, R

def build(role):
    woman=role in ['zena','postacka','lecitel','rosa','technik']
    m=Mesh('role-'+role,2 if woman else 0,woman)
    leather='4b3124';strap='64482f';edge='a58152';metal='70644f';ash='2c2922';cloth='6f654b'
    coats={'kupec':'756244','hlidka':'455345','vojak':'504f3c','lapka':'602f24','stin':'282629',
        'general':'474633','lecitel':'a09f88','zena':'625749','rosa':'683f42','postacka':'435468',
        'technik':'3b4950','hostinsky':'522c20','tulak':'5b5040','mechanik':'554435','vedec':'777a6e'}
    color=coats[role]
    def pouch(x,y,z,w,h,col):
        sign=1 if y>0 else -1
        m.box(1,(x,y,z),(w,.066,h),col)
        m.box(1,(x,y+sign*.029,z+.025),(w*1.04,.031,h*.45),leather)
        m.box(1,(x,y+sign*.046,z+.009),(.029,.012,.031),edge)
        m.box(1,(x,y+sign*.055,z+.009),(.012,.008,.016),ash)
    def bedroll(y,z,w,r,col):
        m.loft(1,[(w*k,r*l,r*l) for k,l in [(-.505,.63),(-.49,.94),(-.34,1),(-.29,.89),(0,1.04),(.29,.9),(.34,1),(.49,.94),(.505,.65)]],
               col,n=16,rot=R(0,pi/2),offset=(0,y,z),fold=.048)
        for s in (-1,1):
            m.loft(1,[(w*k*s,r*1.01,r*1.01) for k in ([.266,.319] if s>0 else [.319,.266])],leather,n=14,offset=(0,y,z),rot=R(0,pi/2))
            m.box(1,(w*.294*s,y+r,z),(.032,.01,.032),edge)
    def strapAcross(side):
        pts=[(-.141,-.058,.495),(-.113,-.142,.418),(-.036,-.163,.321),(.07,-.154,.218),(.156,-.091,.139),(.176,.03,.106)]
        for k,((x,y,z),(a,b,c)) in enumerate(zip(pts,pts[1:])):
            m.band(1,(side*x,y,z),(side*a,b,c),.021,leather)
            m.band(1,(side*x+.011,y-.013,z),(side*a+.011,b-.013,c),.005,strap)
        m.box(1,(-side*.076,-.167,.37),(.054,.018,.042),edge,rot=R(0,-side*.65))
        m.box(1,(-side*.076,-.178,.37),(.033,.008,.018),leather,rot=R(0,-side*.65))
    def apron():
        for s in (-1,1):
            m.band(1,(s*.075,-.083,.519),(s*.093,-.159,.37),.013,leather)
        m.loft(1,[(z,w,d,0,y) for z,w,d,y in [(-.095,.184,.023,-.141),(-.073,.185,.021,-.139),(.069,.163,.024,-.133),
               (.127,.164,.028,-.122),(.261,.124,.026,-.137),(.361,.112,.025,-.143),(.381,.115,.021,-.145)]],
               color,power=.38,fold=.036)
        for s in (-1,1):
            m.ell(1,(s*.078,-.169,.345),(.008,.005,.008),edge,n=7)
            m.band(1,(s*.153,-.151,-.071),(s*.092,-.163,.356),.004,strap)
        pouch(.014,-.167,.116,.14,.109,leather)
    if role in ('kupec','tulak','zena','postacka','rosa'):
        strapAcross(-1 if role in ('zena','rosa') else 1)
        pouch(.134,-.103,.131,.112,.138,color)
        if role in ('kupec','tulak','zena'):
            size=.5 if role=='kupec' else .373 if role=='tulak' else .28
            m.box(1,(0,.211,.284),(size*.84,.244,size),color)
            m.box(1,(0,.219,.291+size*.354),(size*.88,.251,.1),leather)
            for s in (-1,1):
                m.box(1,(s*size*.296,.34,.283),(.032,.023,size*.933),leather)
                pouch(s*.084,.353,.236,.127,.144,strap)
            bedroll(.236,.302+size*.5,size*1.18,.076,cloth)
            if role=='kupec':
                for i in range(3):m.band(1,(.175,.32,.156+i*.056),(.177,.421,.169+i*.056),.033,'6a4532')
        else:
            pouch(-.029,.302,.272,.261,.191,color)
            if role=='postacka':
                for i in range(4):m.box(1,(.019-i*.019,.321,.38+i*.011),(.161,.008,.089),'b19e75',rot=R(0,-.106+.075*i))
            else:
                for i in range(13):
                    t=i*pi/12;m.ell(1,(.117*cos(t),-.167+.018*abs(cos(t)),.447-.081*sin(t)),(.008,.011,.014),edge if i%2 else '4d2427',n=6)
    if role in ('hostinsky','mechanik','technik'):
        apron()
        m.loft(0,[(.041,.19,.15),(.067,.197,.159),(.091,.186,.15)],leather,power=.78)
        for j in range(4):
            x=.06-j*.036
            m.band(1,(x,-.179,.122),(x+.018,-.179,.239-.017*(j%3)),.008,metal if j%2 else strap)
        if role!='hostinsky':
            for j in range(5):m.box(1,(.096,.195+j*.018,.274),(.11,.014,.194),'494237' if j%2 else edge)
            m.box(1,(.096,.233,.274),(.132,.12,.064),leather)
        else:m.box(1,(-.13,-.139,.037),(.102,.035,.224),'b7a481',rot=R(.142,.088,.276))
    if role in ('lecitel','vedec'):
        accent='822b21' if role=='lecitel' else '3f5b5e'
        m.box(1,(0,.288,.311),(.279,.129,.256),color)
        m.box(1,(0,.358,.311),(.205,.023,.163),'c9bd97')
        for w,h in ((.122,.034),(.035,.124)):m.box(1,(0,.376,.311),(w,.012,h),accent)
        m.loft(6,[(-.214,.073,.082),(-.201,.079,.084),(-.14,.085,.091),(-.132,.082,.086)],accent,fold=.035)
        for j in range(4):
            x=-.067+j*.041
            m.band(1,(x,-.173,.177),(x,-.171,.267),.016,'76603b' if j%2 else '46665a')
            m.box(1,(x,-.172,.268),(.026,.034,.027),'9c9481')
        m.box(1,(0,-.182,.215),(.187,.021,.047),leather)
        m.box(1,(-.089,-.152,.376),(.066,.012,.081),'b1a383',rot=R(0,.176,.26))
    if role in ('general','stin','hlidka','vojak','lapka'):
        mask='786547' if role=='general' else '3b3028'
        for side in (-1,1):
            bone=6 if side==-1 else 12
            m.loft(bone,[(-.137,.085,.091),(-.12,.093,.092),(-.093,.094,.1),(-.021,.096,.105),(.041,.077,.081),(.059,.046,.054)],
                   color,offset=(side*.024,0,0),fold=.059,power=.74)
            m.loft(bone,[(-.123,.094,.099),(-.108,.097,.103)],edge if role=='general' else mask,offset=(side*.024,0,0))
            for j in range(3):m.box(bone,(side*.116,-.024,-.016-j*.023),(.012,.074,.012),edge if role!='stin' else metal,rot=R(.32,0,-.18*side))
            pouch(side*.136,-.138,.114,.092,.102,mask)
        if role=='lapka':
            strapAcross(1);bedroll(.291,.47,.47,.064,'60362a')
            for j in range(4):
                x=.106-.016*j
                m.band(12,(x,0,.002),(x+.046,0,.073+j*.016),.012,metal)
        elif role=='general':
            for j in range(3):
                x=.053+j*.026
                m.box(1,(x,-.194,.392),(.023,.011,.043),'8d2a21' if j!=1 else 'b6914b')
                m.ell(1,(x,-.196,.361),(.016,.006,.02),edge,n=8)
        else:
            for j in range(4):
                m.box(1,(0,.295,.171+j*.059),(.235,.04,.031),leather)
            m.band(1,(.109,.219,.452),(.135,.231,.793),.004,ash)
            m.box(1,(.104,.219,.451),(.08,.091,.131),ash)
    return m.save()
if __name__=='__main__':
    roles='tulak hlidka zena lecitel kupec mechanik rosa postacka technik hostinsky lapka vojak stin general vedec'.split()
    (assets/'modely-profese.js').write_text(''.join(map(build,roles)))

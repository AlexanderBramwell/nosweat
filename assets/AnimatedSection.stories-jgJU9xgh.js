import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{t}from"./react-zAC5UQ6u.js";import{t as n}from"./jsx-runtime-tLXMZmm6.js";import{n as r,t as i}from"./Card-D1i-1r7e.js";var a,o,s,c,l,u,d,f,p,m,h,g;function _(){return(_=e((()=>{a=`_animated_jbzor_75`,o=`_visible_jbzor_79`,s=`_fadeInUp_jbzor_79`,c=`_fadeInScale_jbzor_83`,l=`_slideInRight_jbzor_87`,u=`_stagger_jbzor_92`,d=`_fadeInDown_jbzor_131`,f=`_glassShimmer_jbzor_131`,p=`_softPulse_jbzor_131`,m=`_float_jbzor_131`,h=`_modalEntrance_jbzor_131`,g={animated:a,visible:o,fadeInUp:s,fadeInScale:c,slideInRight:l,stagger:u,fadeInDown:d,glassShimmer:f,softPulse:p,float:m,modalEntrance:h}})))()}var v,y,b;function x(){return(x=e((()=>{v=t(),_(),y=n(),b=({children:e,animation:t=`fadeInUp`,delay:n=0,stagger:r=!1,threshold:i=.15,className:a=``,style:o,...s})=>{let c=v.useRef(null),[l,u]=v.useState(!1);v.useEffect(()=>{let e=c.current;if(!e||t===`none`){u(!0);return}let n=new IntersectionObserver(([e])=>{e.isIntersecting&&(u(!0),n.disconnect())},{threshold:i});return n.observe(e),()=>n.disconnect()},[t,i]);let d=[g.animated,t===`none`?``:g[t],l?g.visible:``,r?g.stagger:``,a].filter(Boolean).join(` `);return y.jsx(`div`,{ref:c,className:d,style:{...o,"--animation-delay":`${n}ms`},...s,children:e})}})))()}var S,C,w,T,E;function D(){return(D=e((()=>{x(),r(),S=n(),C={title:`Common/AnimatedSection`,component:b,argTypes:{animation:{control:`inline-radio`,options:[`fadeInUp`,`fadeInScale`,`slideInRight`,`none`]},delay:{control:{type:`number`}},stagger:{control:`boolean`}},args:{animation:`fadeInUp`,delay:0,stagger:!1,children:null}},w={render:e=>S.jsx(b,{...e,children:S.jsxs(i,{variant:`raised`,children:[S.jsx(`h3`,{style:{marginTop:0},children:`Reveals on scroll`}),S.jsx(`p`,{style:{color:`var(--color-muted)`},children:`This block animates in when it enters the viewport.`})]})})},T={args:{stagger:!0},render:e=>S.jsx(b,{...e,children:[1,2,3].map(e=>S.jsxs(i,{variant:`raised`,style:{marginBottom:`0.75rem`},children:[`Item `,e]},e))})},E=[`FadeInUp`,`Staggered`],w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  render: (args) => (
    <AnimatedSection {...args}>
      <Card variant="raised">
        <h3 style={{ marginTop: 0 }}>Reveals on scroll</h3>
        <p style={{ color: 'var(--color-muted)' }}>This block animates in when it enters the viewport.</p>
      </Card>
    </AnimatedSection>
  ),
}`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  args: { stagger: true },
  render: (args) => (
    <AnimatedSection {...args}>
      {[1, 2, 3].map((n) => (
        <Card key={n} variant="raised" style={{ marginBottom: '0.75rem' }}>Item {n}</Card>
      ))}
    </AnimatedSection>
  ),
}`,...T.parameters?.docs?.source}}}})))()}D();export{w as FadeInUp,T as Staggered,E as __namedExportsOrder,C as default};
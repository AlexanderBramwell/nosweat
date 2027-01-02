import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{t}from"./react-zAC5UQ6u.js";import{t as n}from"./jsx-runtime-tLXMZmm6.js";import{n as r,t as i}from"./ImageUpload-DwEOJM7F.js";var a,o,s,c,l,u,d;function f(){return(f=e((()=>{a=t(),r(),o=n(),s={title:`Gym Admin/ImageUpload`,component:i,args:{label:`Logo`,description:`Use a transparent PNG, around 240px tall.`,value:``,gymId:`gym-1`,assetType:`logo`,onUpload:()=>{},onRemove:()=>{}}},c=e=>{let[t,n]=a.useState(e.value);return o.jsx(`div`,{style:{maxWidth:420},children:o.jsx(i,{...e,value:t,onUpload:n,onRemove:()=>n(``)})})},l={render:e=>o.jsx(c,{...e})},u={args:{label:`Hero Background`,description:`Recommended 1920x1080px.`,value:`https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80`,assetType:`hero_image`},render:e=>o.jsx(c,{...e})},d=[`Empty`,`WithImage`],l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{ render: (args) => <Interactive {...args} /> }`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'Hero Background',
    description: 'Recommended 1920x1080px.',
    value: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80',
    assetType: 'hero_image',
  },
  render: (args) => <Interactive {...args} />,
}`,...u.parameters?.docs?.source}}}})))()}f();export{l as Empty,u as WithImage,d as __namedExportsOrder,s as default};
import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./decorators-3R1MkZ9f.js";import{t as r}from"./jsx-runtime-tLXMZmm6.js";import{a as i,i as a}from"./CardFields-BDRXmiUU.js";import{n as o,t as s}from"./stripe-CUOaiEG_.js";import{n as c,r as l,t as u}from"./StripeCardSetupForm-9J4O1i18.js";var d,f,p,m,h;function g(){return(g=e((()=>{i(),l(),s(),n(),d=r(),f={title:`Modals/StripeCardSetupForm`,component:c,decorators:[t],args:{userId:`user-1`,gymId:`gym-1`,onSuccess:()=>{},onError:()=>{}}},p={},m={render:e=>d.jsx(a,{stripe:o,children:d.jsx(u,{userId:e.userId,clientSecret:`seti_mock_secret_mock`,onSuccess:e.onSuccess,onError:e.onError})})},h=[`Default`,`CardStep`],p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{}`,...p.parameters?.docs?.source}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  render: (args) => (
    <Elements stripe={stripePromise}>
      <SetupForm
        userId={args.userId}
        clientSecret="seti_mock_secret_mock"
        onSuccess={args.onSuccess}
        onError={args.onError}
      />
    </Elements>
  ),
}`,...m.parameters?.docs?.source}}}})))()}g();export{m as CardStep,p as Default,h as __namedExportsOrder,f as default};
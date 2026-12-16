import{b as s,w as g,c as l,j as n,r as m}from"./iframe-3wWzuJMo.js";import{C as i}from"./CustomDomainPanel-K9oHEBoX.js";import"./preload-helper-PPVm8Dsz.js";import"./auth-CUAkDCi-.js";import"./Button-BiQMHHEV.js";import"./Card-BSTekfLq.js";import"./Section-EHgQMo6Y.js";import"./Container-o1PFngMa.js";import"./Modal-Lel9yqRd.js";import"./CloseButton-q3PKNubl.js";import"./Select-DAnouqL2.js";import"./useDismiss-CCM6ceXE.js";import"./NumberInput-Bf3MzFRO.js";import"./DurationInput-xzTqpQqd.js";import"./InfoTooltip-B12pRBR5.js";import"./index-DE1yFPr8.js";import"./index-BSuXxVSX.js";import"./FeatureNotEnabled-BD4-nWOz.js";import"./features-CdxOifmC.js";import"./EmptyStatePreview-B0m8xSF0.js";import"./StatusBadge-Bk8Tjs4b.js";import"./DetailGrid-Bzrmy4SV.js";import"./SelectableCard-y9bN4kqM.js";import"./InfoBox-Be76ECMk.js";import"./CardFields-2BuIMLdd.js";import"./SectionNav-CObvCI10.js";import"./RouteFallback-CE-nQ7vI.js";const B={title:"Gym Admin/CustomDomainPanel",component:i,parameters:{layout:"fullscreen",auth:l},decorators:[g],args:{gymName:"Iron Forge Fitness",slug:"iron-forge",onNameChange:()=>{},onSlugChange:()=>{}}},a=r=>{const[p,c]=m.useState(r.gymName),[u,d]=m.useState(r.slug);return n.jsx(i,{...r,gymName:p,onNameChange:c,slug:u,onSlugChange:d})},e={render:r=>n.jsx(a,{...r})},o={parameters:{tenant:{gym:{...s,custom_domain:null,custom_domain_status:"none"}}},render:r=>n.jsx(a,{...r})},t={parameters:{tenant:{gym:{...s,custom_domain_status:"pending"}}},render:r=>n.jsx(a,{...r})};e.parameters={...e.parameters,docs:{...e.parameters?.docs,source:{originalSource:`{
  render: args => <Wrapper {...args} />
}`,...e.parameters?.docs?.source}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  parameters: {
    tenant: {
      gym: {
        ...mockGym,
        custom_domain: null,
        custom_domain_status: 'none'
      }
    }
  },
  render: args => <Wrapper {...args} />
}`,...o.parameters?.docs?.source}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  parameters: {
    tenant: {
      gym: {
        ...mockGym,
        custom_domain_status: 'pending'
      }
    }
  },
  render: args => <Wrapper {...args} />
}`,...t.parameters?.docs?.source}}};const H=["DomainVerified","NotConfigured","PendingDns"];export{e as DomainVerified,o as NotConfigured,t as PendingDns,H as __namedExportsOrder,B as default};

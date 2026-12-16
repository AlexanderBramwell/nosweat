import{i as t,j as e,u as o}from"./iframe-3wWzuJMo.js";import{g as l}from"./features-CdxOifmC.js";import"./Button-BiQMHHEV.js";import"./Card-BSTekfLq.js";import{S as m}from"./Section-EHgQMo6Y.js";import{C as s}from"./Container-o1PFngMa.js";import"./Modal-Lel9yqRd.js";import"./CloseButton-q3PKNubl.js";import"./Select-DAnouqL2.js";import"./NumberInput-Bf3MzFRO.js";import"./DurationInput-xzTqpQqd.js";import"./InfoTooltip-B12pRBR5.js";import"./EmptyStatePreview-B0m8xSF0.js";import"./StatusBadge-Bk8Tjs4b.js";import"./DetailGrid-Bzrmy4SV.js";import"./SelectableCard-y9bN4kqM.js";import"./InfoBox-Be76ECMk.js";import"./CardFields-2BuIMLdd.js";import"./SectionNav-CObvCI10.js";import"./RouteFallback-CE-nQ7vI.js";const c=({feature:a,children:n,fallback:r=null})=>t(a)?e.jsx(e.Fragment,{children:n}):e.jsx(e.Fragment,{children:r});c.__docgenInfo={description:"",methods:[],displayName:"FeatureGate",props:{feature:{required:!0,tsType:{name:"union",raw:`| 'class_booking'\r
| 'wod_programming'\r
| 'coach_profiles'\r
| 'day_passes'\r
| 'trial_memberships'\r
| 'service_booking'\r
| 'coach_analytics'\r
| 'member_management'\r
| 'custom_domain'`,elements:[{name:"literal",value:"'class_booking'"},{name:"literal",value:"'wod_programming'"},{name:"literal",value:"'coach_profiles'"},{name:"literal",value:"'day_passes'"},{name:"literal",value:"'trial_memberships'"},{name:"literal",value:"'service_booking'"},{name:"literal",value:"'coach_analytics'"},{name:"literal",value:"'member_management'"},{name:"literal",value:"'custom_domain'"}]},description:""},children:{required:!0,tsType:{name:"ReactNode"},description:""},fallback:{required:!1,tsType:{name:"ReactNode"},description:"Content to show when feature is disabled - null on public site, placeholder in builder",defaultValue:{value:"null",computed:!1}}}};const u=({feature:a})=>{const{gym:n}=o(),r=l(a),i=r?.name||a;return e.jsx(m,{spacing:"relaxed",background:"surface",children:e.jsx(s,{children:e.jsxs("div",{style:{textAlign:"center",padding:"4rem 1rem"},children:[e.jsx("div",{style:{fontSize:"3rem",marginBottom:"1rem"},children:r?.icon||"🔒"}),e.jsxs("h2",{style:{marginBottom:"0.75rem"},children:[i," is not available"]}),e.jsxs("p",{style:{color:"var(--color-muted)",maxWidth:"480px",margin:"0 auto"},children:["This feature is not currently enabled for ",n?.name||"this gym",". Contact your gym administrator for more information."]})]})})})};u.__docgenInfo={description:`Friendly page-level fallback shown when a user navigates to a route\r
whose feature is disabled for their gym.`,methods:[],displayName:"FeatureNotEnabled",props:{feature:{required:!0,tsType:{name:"union",raw:`| 'class_booking'\r
| 'wod_programming'\r
| 'coach_profiles'\r
| 'day_passes'\r
| 'trial_memberships'\r
| 'service_booking'\r
| 'coach_analytics'\r
| 'member_management'\r
| 'custom_domain'`,elements:[{name:"literal",value:"'class_booking'"},{name:"literal",value:"'wod_programming'"},{name:"literal",value:"'coach_profiles'"},{name:"literal",value:"'day_passes'"},{name:"literal",value:"'trial_memberships'"},{name:"literal",value:"'service_booking'"},{name:"literal",value:"'coach_analytics'"},{name:"literal",value:"'member_management'"},{name:"literal",value:"'custom_domain'"}]},description:""}}};export{c as F,u as a};

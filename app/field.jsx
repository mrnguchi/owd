export default function Field({icon:Icon,label,wide,...props}){
  return <label className={wide?'wideField':undefined}>
    <span>{label}{props.required&&<b aria-hidden="true"> *</b>}</span>
    <span className="fieldBox"><Icon size={19} aria-hidden="true"/><input {...props}/></span>
  </label>
}



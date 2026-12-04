const steps = [
  ['SUPERVISOR','create-project','Tạo dự án'],
  ['PM','draft-route','Nhập và trình tim tuyến'],
  ['SUPERVISOR','geometry','Duyệt tim tuyến'],
  ['PM','publish-segments','Chia đoạn tuyến'],
  ['PM','assign-survey','Phân công bay'],
  ['OPERATOR','survey-operator','Nhận việc và nộp video'],
  ['PM','ai-workspace','Duyệt phát hiện AI'],
  ['PM','repair-measurement','Giao và duyệt đo đạc'],
  ['CREW','repair-studio','Đo đạc và nộp bằng chứng'],
  ['SUPERVISOR','repairs','Duyệt đề xuất sửa chữa'],
  ['PM','repair-items','Giao Crew sửa chữa'],
  ['CREW','repair-studio','Nộp kết quả sửa chữa'],
  ['PM','repair-items','Duyệt kết quả Crew nộp'],
  ['SUPERVISOR','repairs','Xác nhận hoàn tất'],
];
export function TestSteps({project}:{project?:string}){
 if(location.origin!=='http://127.0.0.1:4177')return null;
 return <details className="panel"><summary>Chuẩn bị và tiếp tục luồng test</summary>
 <p>Chọn bước cần thử. Studio mở đúng vai trò ở tab bên cạnh. Bạn duyệt tim tuyến và sửa chữa ngay trong Web Sup.</p>
 <nav className="testSteps">{steps.map(([role,step,label])=>{
 if(step!=='create-project'&&!project)return null;
 if(step==='repairs'||step==='geometry')return <a key={label} href={'#/'+project+'/'+step}>{label}<small>{role}</small></a>;
 const query=new URLSearchParams({role,step});if(project && step!=='create-project')query.set('project',project);
 return <a key={label} href={'https://localhost:8744/?'+query} target="roadguardDockerStudio">{label}<small>{role}</small></a>;
 })}</nav></details>;
}

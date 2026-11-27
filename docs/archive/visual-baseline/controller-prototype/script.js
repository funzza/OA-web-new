(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const previewParameters = new URLSearchParams(location.search);
  if(previewParameters.get('embed')==='1')document.body.classList.add('embedded-preview');
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const text = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const lists = {
    '公司新闻': [['喜报 热烈祝贺我司荣获“优秀会员单位”及个人荣誉','2023-02-23'],['“走进科技 你我同行”——2022年全国公路科技活动','2022-05-23'],['热烈祝贺南昌市S515线公路工程顺利交工验收','2022-04-21'],['宏发路桥招聘信息｜欢迎您加入我们','2021-08-19']],
    '红头文件': [['关于修订各中心、各部门职责及岗位说明书的通知','2022-01-21'],['关于2021年第四季度部门及个人奖项表彰的通知','2022-01-21'],['关于印发端芸造价技术咨询服务收费标准的通知','2021-12-29'],['（2021年）85号文 关于开展在建项目检查的通知','2021-12-10']],
    '规章制度': [['关于印发公司绩效管理制度的通知','2026-07-23'],['关于印发公司薪酬管理制度的通知','2024-12-30'],['关于规范员工外勤打卡的通知','2024-11-12'],['关于印发公司绩效管理制度的通知','2024-09-23']],
    '企业文化': [['【科普基地】科技改变生活 创新赢得未来','2026-09-29'],['九月全国公路科普教育月 科技改变生活','2026-09-15'],['传承红色兴国魂 砥砺初心筑路魂','2026-06-30'],['2026年全国科技活动周｜江西省公路科普基地','2026-05-20']],
    '通知': [['2026年国庆节、中秋节放假通知','2026-09-16'],['关于公司开展全员培训的通知','2026-07-22'],['端午节放假通知','2026-06-15']],
    '公告': [['元旦放假通知','2024-12-27'],['国庆节放假通知','2024-09-23'],['端午节放假通知','2024-06-03']]
  };
  const categoryIcons = {'公司新闻':'file','红头文件':'folder','规章制度':'check-circle','企业文化':'grid','通知':'bell','公告':'file'};
  const cardMarkup = title => `<header class="card-header"><h2>${icon(categoryIcons[title])}${text(title)}</h2><button type="button" class="card-more" data-list="${text(title)}">更多${icon('chevron')}</button></header><div class="information-list">${lists[title].map(([label,date])=>`<button type="button" class="information-item" data-article="${text(label)}" data-date="${date}"><span class="item-title">${text(label)}</span><time datetime="${date}">${date.slice(5)}</time></button>`).join('')}</div>`;
  $('#informationGrid').innerHTML = ['公司新闻','红头文件','规章制度','企业文化'].map(title=>`<section class="card information-card">${cardMarkup(title)}</section>`).join('');
  $$('[data-rail-list]').forEach(el => el.innerHTML = cardMarkup(el.dataset.railList));

  function querySchedule(){
    const value=$('#scheduleDate').value;
    if(!value){toast('请选择日程日期。',true);return;}
    const [,month,day]=value.split('-');$('#selectedCalendarDate').textContent=`${Number(month)} 月 ${Number(day)} 日`;
  }
  $('#querySchedule').addEventListener('click',querySchedule);

  function toast(message,error=false){
    const el=document.createElement('div');el.className=`toast${error?' error':''}`;el.innerHTML=icon(error?'info':'check-circle');
    const copy=document.createElement('span');copy.textContent=message;el.append(copy);$('#toastRegion').append(el);setTimeout(()=>el.remove(),3600);
  }
  const dialog=$('#previewDialog');
  function openDialog(title,content){$('#dialogTitle').textContent=title;$('#dialogContent').innerHTML=content;dialog.showModal();}
  $('#closeDialog').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});

  function closeNav(){$('#sidebar').classList.remove('open');$('#navBackdrop').hidden=true;$('#mobileMenu').setAttribute('aria-expanded','false');}
  $('#mobileMenu').addEventListener('click',()=>{const open=$('#sidebar').classList.toggle('open');$('#navBackdrop').hidden=!open;$('#mobileMenu').setAttribute('aria-expanded',open);});
  $('#navBackdrop').addEventListener('click',closeNav);
  $('#flowNavToggle').addEventListener('click',()=>{const expand=$('#flowNavToggle').getAttribute('aria-expanded')!=='true';$('#flowNavToggle').setAttribute('aria-expanded',expand);$('#flowNav').hidden=!expand;});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeNav();});

  function showPage(page){
    const formPage=page==='form';$('#homePage').hidden=formPage;$('#formPage').hidden=!formPage;
    $('#breadcrumbCurrent').textContent=formPage?'流程 / 休假流程申请':'首页';$('#readonlyToggle').hidden=!formPage;
    $$('[data-page]').forEach(button=>{button.classList.toggle('selected',button.dataset.page===page);button.setAttribute('aria-pressed',button.dataset.page===page);});
    $$('[data-nav]').forEach(el=>el.classList.toggle('active',el.dataset.nav===page));
    if(formPage){$('#flowNav').hidden=false;$('#flowNavToggle').setAttribute('aria-expanded','true');}
    closeNav();window.scrollTo({top:0,behavior:'instant'});document.title=`${formPage?'请假申请':'工作台'} · 宏发路桥 OA 设计样板`;
  }
  function route(){const target=location.hash.slice(1);if(target.startsWith('section-'))return;showPage(target==='form'?'form':'home');}
  $$('[data-page]').forEach(button=>button.addEventListener('click',()=>{if(location.hash===`#${button.dataset.page}`)showPage(button.dataset.page);else location.hash=button.dataset.page;}));
  window.addEventListener('hashchange',route);route();

  const phoneDialog=$('#phoneDemoDialog'), phoneFrame=$('#phonePreviewFrame'), phoneToggle=$('#mobileDemoToggle');
  function showPhonePage(page){
    $$('[data-phone-page]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.phonePage===page));
    const target=new URL('index.html',location.href);target.searchParams.set('embed','1');
    if(readonly)target.searchParams.set('readonly','1');target.hash=page;
    phoneFrame.src=target.href;
  }
  phoneToggle.addEventListener('click',()=>{
    if(phoneDialog.open){phoneDialog.close();return;}
    phoneDialog.showModal();phoneToggle.setAttribute('aria-expanded','true');
    showPhonePage($('#formPage').hidden?'home':'form');
  });
  $$('[data-phone-page]').forEach(button=>button.addEventListener('click',()=>showPhonePage(button.dataset.phonePage)));
  $('#closePhoneDemo').addEventListener('click',()=>phoneDialog.close());
  phoneDialog.addEventListener('close',()=>phoneToggle.setAttribute('aria-expanded','false'));
  phoneDialog.addEventListener('click',event=>{if(event.target===phoneDialog){const r=phoneDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)phoneDialog.close();}});

  function selectFlow(tab){
    $$('[data-flow-tab]').forEach(button=>{const selected=button.dataset.flowTab===tab;button.classList.toggle('selected',selected);button.setAttribute('aria-selected',selected);});
    $('#flowEmpty').setAttribute('aria-labelledby',tab==='done'?'doneTab':'todoTab');
    $('#flowEmptyTitle').textContent=tab==='done'?'当前暂无已办事宜':'当前暂无待办事宜';$('#flowEmptyCopy').textContent=tab==='done'?'处理过的流程，会在这里保留记录。':'有新的待办时，会在这里集中显示。';
  }
  $$('[data-flow-tab]').forEach(button=>button.addEventListener('click',()=>selectFlow(button.dataset.flowTab)));
  $$('[data-focus-flow]').forEach(button=>button.addEventListener('click',event=>{event.preventDefault();history.replaceState(null,'','#home');showPage('home');selectFlow(button.dataset.focusFlow);$('#flowCenter').scrollIntoView({behavior:'smooth',block:'center'});}));

  $$('[data-form-tab]').forEach(button=>button.addEventListener('click',()=>{
    $$('[data-form-tab]').forEach(tab=>tab.setAttribute('aria-selected',tab===button));
    ['fields','diagram','logs'].forEach(id=>$(`#${id}Panel`).hidden=id!==button.dataset.formTab);
  }));
  function markSection(id){$$('.form-index a').forEach(link=>link.classList.toggle('active',link.getAttribute('href')===`#${id}`));}
  $$('.form-index a').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();const section=$(link.getAttribute('href'));section.scrollIntoView({behavior:'smooth',block:'start'});markSection(section.id);}));

  document.addEventListener('click',event=>{
    const category=event.target.closest('[data-list]');
    if(category){const title=category.dataset.list,entries=lists[title]||[];openDialog(title,entries.length?`<ul class="dialog-list">${entries.map(([label,date])=>`<li>${text(label)}<time>${date}</time></li>`).join('')}</ul>`:'<div class="panel-empty">'+icon('folder')+'<strong>暂无数据</strong></div>');}
    const article=event.target.closest('[data-article]');if(article)openDialog(article.dataset.article,`<time class="dialog-copy">${text(article.dataset.date)}</time><div class="panel-empty">${icon('file')}<strong>正文内容未载入</strong></div>`);
    if(event.target.closest('[data-calendar-today]')){$('#scheduleDate').value='2026-10-13';querySchedule();}
  });
  $('#addSchedule').addEventListener('click',()=>{
    openDialog('新增日程',`<form class="schedule-editor" id="scheduleEditor"><label>日程标题<input required id="scheduleTitle" placeholder="请输入日程标题" maxlength="80"></label><label>日程日期<input type="date" value="${text($('#scheduleDate').value||'2026-10-13')}" required></label><div class="dialog-actions"><button type="button" class="button button-secondary" id="scheduleCancel">取消</button><button class="button button-primary" type="submit">保存</button></div></form>`);
    $('#scheduleCancel').addEventListener('click',()=>dialog.close());$('#scheduleEditor').addEventListener('submit',event=>{event.preventDefault();dialog.close();toast('日程演示已完成，未写入业务数据。');});
  });

  const form=$('#leaveForm');let readonly=false,attachments=[];
  const editableFields=$$('input:not([readonly]),select,textarea',form);
  function setReadonly(value){
    readonly=value;document.body.classList.toggle('readonly',readonly);editableFields.forEach(field=>field.disabled=readonly);
    $('#readonlyToggle').textContent=readonly?'切换填写':'切换只读';$('#readonlyToggle').setAttribute('aria-pressed',readonly);$('#formStatus').textContent=readonly?'查看':'草稿';$('#cancelDraft').hidden=readonly;
  }
  $('#readonlyToggle').addEventListener('click',()=>setReadonly(!readonly));
  if(previewParameters.get('readonly')==='1')setReadonly(true);
  $('#reason').addEventListener('input',()=>$('#reasonCount').textContent=$('#reason').value.length);
  const errors={leaveType:'leaveTypeError',headquarters:'headquartersError',reason:'reasonError',startDate:'dateError',endDate:'dateError'};
  function setError(id,message){const field=$(`#${id}`),error=$(`#${errors[id]}`);field.setAttribute('aria-invalid','true');error.textContent=message;error.hidden=false;}
  function clearErrors(){Object.keys(errors).forEach(id=>{$(`#${id}`).removeAttribute('aria-invalid');$(`#${errors[id]}`).hidden=true;});}
  editableFields.forEach(field=>field.addEventListener('input',()=>{if(errors[field.id]){field.removeAttribute('aria-invalid');$(`#${errors[field.id]}`).hidden=true;}}));
  function validate(){
    clearErrors();let first=null;
    [['leaveType','请选择请假类型。'],['startDate','请完整填写请假开始、结束日期。'],['endDate','请完整填写请假开始、结束日期。'],['headquarters','请选择是否为总部员工。'],['reason','请填写请假事由。']].forEach(([id,message])=>{if(!$(`#${id}`).value.trim()){setError(id,message);first=first||$(`#${id}`);}});
    if($('#startDate').value&&$('#endDate').value&&$('#startDate').value>$('#endDate').value){setError('endDate','结束日期不能早于开始日期。');first=first||$('#endDate');}
    if(first){first.scrollIntoView({behavior:'smooth',block:'center'});first.focus({preventScroll:true});toast('请检查标记的必填项目。',true);return false;}return true;
  }
  form.addEventListener('submit',event=>{event.preventDefault();if(readonly||!validate())return;toast('提交交互演示完成，未发送业务请求。');});
  $('#saveDraft').addEventListener('click',()=>{if(readonly)return;$('#saveHint').textContent='本页演示内容已保留。';toast('已在当前页面保留填写内容。');});
  $('#cancelDraft').addEventListener('click',()=>{
    openDialog('撤销当前填写',`<p>确认清空本页的填写内容？</p><div class="dialog-actions"><button class="button button-secondary" id="keepDraft">继续填写</button><button class="button button-primary" id="confirmCancel">确认清空</button></div>`);
    $('#keepDraft').addEventListener('click',()=>dialog.close());$('#confirmCancel').addEventListener('click',()=>{form.reset();attachments=[];renderAttachments();clearErrors();$('#reasonCount').textContent='0';$('#saveHint').textContent='填写完成后，可保存或提交申请。';dialog.close();toast('本页填写内容已清空。');});
  });
  function renderAttachments(){
    $('#attachmentList').innerHTML=attachments.map((file,index)=>`<li>${icon('file')}<span>${text(file.name)}</span><small>${Math.max(1,Math.round(file.size/1024))} KB</small><button type="button" data-remove-file="${index}">移除</button></li>`).join('');
  }
  $('#attachments').addEventListener('change',event=>{attachments.push(...Array.from(event.target.files).map(file=>({name:file.name,size:file.size})));renderAttachments();event.target.value='';});
  $('#attachmentList').addEventListener('click',event=>{const button=event.target.closest('[data-remove-file]');if(button&&!readonly){attachments.splice(Number(button.dataset.removeFile),1);renderAttachments();}});
  if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{const entry=entries.find(item=>item.isIntersecting);if(entry)markSection(entry.target.id);},{rootMargin:'-115px 0px -60% 0px'});$$('.form-section').forEach(el=>observer.observe(el));}
})();

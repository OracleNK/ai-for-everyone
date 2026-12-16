(function(){
  var root=document.documentElement, body=document.body;
  var BASE=body.dataset.base||"/";
  var IS_PUBLIC=body.dataset.public==="1";
  var KEY="aife:lang";
  var isTeacher=body.classList.contains("teacher");
  function applyTitle(l){
    var t=document.querySelector("title"); if(!t||!t.dataset.en) return;
    document.title=(l==="en"?t.dataset.en:(t.dataset.ur||t.dataset.en));
  }
  function currentLang(){return body.classList.contains("lang-ur")?"ur":"en";}
  function setLang(l){
    body.classList.remove("lang-en","lang-ur"); body.classList.add("lang-"+l);
    root.lang=l; root.dir=(l==="ur"?"rtl":"ltr");
    applyTitle(l);
    try{localStorage.setItem(KEY,l)}catch(e){}
  }
  try{
    var saved=localStorage.getItem(KEY);
    if(!isTeacher&&(saved==="en"||saved==="ur")) setLang(saved);
    else if(!isTeacher) applyTitle(currentLang());
  }catch(e){ if(!isTeacher) applyTitle(currentLang()); }
  var toggle=document.getElementById("lang-toggle");
  if(toggle&&!isTeacher) toggle.addEventListener("click",function(){
    setLang(body.classList.contains("lang-ur")?"en":"ur");
  });

  /* progress + lesson states */
  var quizEl=document.getElementById("quiz");
  var mod=body.dataset.module||null;
  var tenant=(function(){
    try{var q=new URLSearchParams(location.search).get("tenant"); if(q) return q;}catch(e){}
    var h=location.hostname;
    var ip=h.charAt(0)==="["||h.indexOf(":")!==-1||/^\d{1,3}(\.\d{1,3}){3}$/.test(h);
    if(!ip&&!/\.pages\.dev$/.test(h)){
      var parts=h.split(".");
      if(parts.length>2&&parts[0]!=="www") return parts[0];
    }
    return body.dataset.tenant||"default";
  })();
  var pkey="aife:progress:"+(mod||"x");

  function steps(){return Array.prototype.slice.call(document.querySelectorAll(".step"))}
  function load(){try{return JSON.parse(localStorage.getItem(pkey)||"{}")}catch(e){return {}}}
  function save(o){try{localStorage.setItem(pkey,JSON.stringify(o))}catch(e){}}
  function render(){
    var all=steps(), done=all.filter(function(s){return s.querySelector(".done").checked}).length;
    var bar=document.getElementById("bar");
    if(bar&&all.length){
      bar.style.width=(100*done/all.length)+"%";
      var track=bar.parentElement;
      if(track&&track.setAttribute){
        track.setAttribute("aria-valuenow",String(done));
        track.setAttribute("aria-valuemax",String(all.length));
        track.setAttribute("aria-label",done+" of "+all.length+" steps");
      }
    }
    var count=document.getElementById("progress-count");
    if(count){
      var ce=count.querySelector(".en"), cu=count.querySelector(".ur");
      if(ce) ce.textContent=done+" of "+all.length+" steps";
      if(cu) cu.textContent=all.length+" میں سے "+done+" قدم";
    }
    var seenCurrent=false;
    all.forEach(function(s){
      var checked=s.querySelector(".done").checked;
      s.classList.toggle("done",checked);
      s.classList.toggle("is-done",checked);
      s.classList.toggle("is-current",!checked&&!seenCurrent);
      s.classList.toggle("is-next",!checked&&seenCurrent);
      if(!checked) seenCurrent=true;
    });
    updateLocks();
  }
  /* lesson gating: a lesson opens once every step of the previous one is done */
  var lessonEls=Array.prototype.slice.call(document.querySelectorAll(".lesson[data-lesson]"));
  function updateLocks(){
    lessonEls.forEach(function(lesson,i){
      var locked=false;
      if(i>0){
        var boxes=lessonEls[i-1].querySelectorAll(".step .done");
        var allDone=boxes.length>0;
        Array.prototype.forEach.call(boxes,function(b){ if(!b.checked) allDone=false; });
        locked=!allDone;
      }
      lesson.classList.toggle("is-locked",locked);
      lesson.setAttribute("aria-disabled",locked?"true":"false");
      var lock=lesson.querySelector(".lesson-lock");
      if(lock) lock.hidden=!locked;
    });
  }
  function sync(step,done){
    if(!mod||IS_PUBLIC) return;
    fetch(BASE+"api/progress",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({module:mod,step:step,done:done?1:0})}).catch(function(){});
  }
  steps().forEach(function(s){
    var id=s.dataset.step, box=s.querySelector(".done"), st=load();
    box.checked=!!st[id];
    box.addEventListener("change",function(){
      var o=load(); if(box.checked) o[id]=1; else delete o[id]; save(o); render();
      sync(id,box.checked);
    });
  });
  render();

  if(quizEl) quizEl.addEventListener("submit",function(e){
    e.preventDefault();
    var correct=0, qs=quizEl.querySelectorAll("fieldset.q");
    qs.forEach(function(q){
      var picked=quizEl.querySelector('input[name="'+q.dataset.id+'"]:checked');
      var ok=!!picked&&picked.value===q.dataset.answer;
      q.classList.toggle("right",ok); q.classList.toggle("wrong",!ok);
      var why=q.querySelector(".why"); if(why) why.hidden=false;
      if(ok) correct++;
      if(!IS_PUBLIC) fetch(BASE+"api/quiz",{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({module:quizEl.dataset.module,question:q.dataset.id,
          answer:picked?picked.value:null,correct:ok?1:0})}).catch(function(){});
    });
    var old=quizEl.querySelector(".status"); if(old) old.remove();
    var msg=document.createElement("p"); msg.className="status";
    var en=document.createElement("span"); en.className="en"; en.textContent="You got "+correct+" of "+qs.length+".";
    var ur=document.createElement("span"); ur.className="ur"; ur.textContent="آپ نے "+qs.length+" میں سے "+correct+" درست کیے۔";
    msg.appendChild(en); msg.appendChild(ur);
    quizEl.appendChild(msg);
  });

  if(!IS_PUBLIC) fetch(BASE+"api/me").then(function(r){return r.ok?r.json():null}).then(function(u){
    var chip=document.getElementById("user-chip"); if(!chip||!u||!u.name) return;
    chip.textContent=u.name+(u.role==="teacher"?" (teacher)":"");
    chip.href="#";
    chip.onclick=function(e){e.preventDefault();
      fetch(BASE+"api/logout",{method:"POST"}).then(function(){location.href=BASE+"login.html"});};
  }).catch(function(){});

  if(!IS_PUBLIC) fetch(BASE+"api/tenant?slug="+encodeURIComponent(tenant)).then(function(r){return r.ok?r.json():null})
    .then(function(t){ if(!t) return;
      document.querySelectorAll("[data-brand]").forEach(function(el){el.textContent=t.name});
      if(t.accent) document.documentElement.style.setProperty("--accent",t.accent);
    }).catch(function(){});

  var sl=document.getElementById("student-login");
  if(sl) sl.addEventListener("submit",function(e){
    e.preventDefault();
    var code=document.getElementById("code").value.trim();
    fetch(BASE+"api/student/login",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({code:code})}).then(function(r){return r.json().then(function(b){return {ok:r.ok,b:b}});})
      .then(function(x){ if(x.ok) location.href=BASE; else say(x.b.error||"That code did not work."); })
      .catch(function(){say("Could not reach the server.")});
  });
  var tl=document.getElementById("teacher-login");
  if(tl) tl.addEventListener("submit",function(e){
    e.preventDefault();
    var email=document.getElementById("email").value.trim();
    fetch(BASE+"api/teacher/login",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({email:email})}).then(function(r){return r.json();})
      .then(function(b){ say(b.message||"If that address is approved, a link is on its way."); })
      .catch(function(){say("Could not reach the server.")});
  });
  function say(m){var el=document.getElementById("login-msg"); if(el) el.textContent=m;}

  if("serviceWorker" in navigator) navigator.serviceWorker.register(BASE+"sw.js").catch(function(){});

  /* intro video: the YouTube iframe is created only when the poster is clicked */
  Array.prototype.forEach.call(document.querySelectorAll(".video-poster"),function(poster){
    poster.addEventListener("click",function(e){
      var id=poster.getAttribute("data-video-id");
      var frame=poster.parentNode;
      if(!id||!frame) return;
      e.preventDefault();
      var iframe=document.createElement("iframe");
      iframe.src="https://www.youtube-nocookie.com/embed/"+id+"?autoplay=1&rel=0&cc_load_policy=1&modestbranding=1";
      iframe.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.allowFullscreen=true;
      iframe.title=poster.getAttribute("data-video-title")||"Intro video";
      frame.textContent="";
      frame.appendChild(iframe);
      iframe.focus();
    });
  });

  /* one-shot scroll reveals */
  (function(){
    var els=document.querySelectorAll("[data-reveal]");
    if(!els.length) return;
    var reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if(reduce||!("IntersectionObserver" in window)){
      Array.prototype.forEach.call(els,function(el){el.classList.add("is-in")});
      return;
    }
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if(entry.isIntersecting){entry.target.classList.add("is-in");io.unobserve(entry.target);}
      });
    },{threshold:.12,rootMargin:"0px 0px -8% 0px"});
    Array.prototype.forEach.call(els,function(el){el.classList.add("reveal");io.observe(el)});
  })();
})();

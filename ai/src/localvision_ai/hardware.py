import json, platform, subprocess, sys
def inspect():
    import torch
    info={"os":platform.platform(),"python":sys.version,"torch":torch.__version__,"cuda_available":torch.cuda.is_available(),"cuda_runtime":torch.version.cuda,"gpu_count":torch.cuda.device_count()}
    if torch.cuda.is_available():
        info["gpus"]=[{"name":torch.cuda.get_device_name(i),"memory_bytes":torch.cuda.get_device_properties(i).total_memory,"capability":torch.cuda.get_device_capability(i)} for i in range(torch.cuda.device_count())]
        x=torch.rand((1024,1024),device="cuda"); info["tensor_check"] = float((x @ x).mean().cpu())
    try: info["nvidia_smi"]=subprocess.check_output(["nvidia-smi","--query-gpu=name,driver_version,memory.total","--format=csv,noheader"],text=True,encoding="utf-8").strip()
    except Exception as exc: info["nvidia_smi_error"]=str(exc)
    return info
if __name__=="__main__": print(json.dumps(inspect(),ensure_ascii=False,indent=2))
